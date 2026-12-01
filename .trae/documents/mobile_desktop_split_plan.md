# 移动端与桌面端分 UI/UX 实施计划

## 现状调研

### 当前代码结构
```
src/
├── components/
│   ├── layout/AppShell.tsx        ← 导航层已有响应式（≥1024px 侧边栏 / 移动端底栏）
│   ├── ui/                        ← Button/Sheet/EmptyState 等通用组件
│   ├── todo/, course/, pomodoro/, timetable/
├── pages/
│   ├── Today.tsx                  ← 单份代码，靠 lg: 类做 padding 缩放
│   ├── Timetable.tsx              ← 同上
│   ├── Focus.tsx                  ← 同上
│   ├── Todos.tsx
├── db/, stores/, lib/, sync/
```

### 问题
1. **导航层** 已区分（AppShell 里 `hidden lg:flex` vs `lg:hidden`），但分组、命名完全不同，没有统一的路由元数据驱动
2. **页面层** 零区分——Today 在桌面端也是"问候 + 课程 + 待办"垂直堆叠，空间浪费、信息密度不足
3. **缺少平台感知**——每个页面内部不知道当前是 mobile 还是 desktop，无法据此切换布局策略
4. **共享组件**（WeekGrid、TodoItem、TimerRing 等）没有考虑两端使用场景差异

### 设计原则

| 维度 | 移动端（<1024px） | 桌面端（≥1024px） |
|------|-------------------|-------------------|
| 导航 | 5 Tab 底栏（今日/计划/专注/目标/更多），高 56px + 安全区 | 220px 侧边栏，分组显示全部入口 |
| 今日页 | 垂直单列：问候 + 进度环 → 今日课程 → 今日待办 | 2 列网格：左=问候+大进度环+今日课程，右=今日待办+番茄专注入口 |
| 课表 | 横向滚动 7×12 网格（已支持），课程块紧凑 | 完整 7×12 网格 + 右侧今天时间轴面板 |
| 番茄钟 | 居中大环 240px + 模式切换 + 按钮 + 今日统计 | 左大 320px 环 + 右面板（控制+模式+统计+历史番茄列表） |
| 待办 | 单列表分组（进行中/已完成） | 左侧筛选栏 + 右侧卡片网格 |
| 交互 | 底部 Sheet 表单、44px 最小点击区 | 右侧 Drawer / 页面内嵌表单 |
| 字号/密度 | 正文 15px、宽松行高 | 正文 14px、适当紧凑 |

## 要改的文件和模块

### 新文件
- `src/hooks/usePlatform.ts` — 监听媒体查询，返回 `'mobile' | 'desktop'`
- `src/components/layout/platform/` — 每个页面各一套桌面布局（可选策略 B）

### 要改的文件
| 文件 | 改动 |
|------|------|
| `src/components/layout/AppShell.tsx` | 保持导航层，但把 mobileTabs / desktopSections 提取为路由元数据源 |
| `src/pages/Today.tsx` | 按平台拆：移动端保留单列，桌面端改 2 列网格 |
| `src/pages/Timetable.tsx` + `WeekGrid.tsx` | 桌面端加右侧今日面板，课程块信息更丰富 |
| `src/pages/Focus.tsx` | 桌面端改左右分栏，大环移左、控制+统计+历史放右 |
| `src/pages/Todos.tsx` | 桌面端改双栏：筛选/课程在左、卡片网格在右 |
| `src/components/pomodoro/TimerRing.tsx` | 接受 size prop（已有），桌面端可更大 320px |
| `src/components/todo/TodoItem.tsx` | 桌面端模式下改用卡片样式 |
| `src/index.css` | 桌面端适当收紧排版密度（14px 正文） |

### 不改的模块
- 数据层（db/、stores/、sync/）— 平台无关
- lib/ — 工具函数纯逻辑
- 通用 UI 组件（Button、Sheet、EmptyState）— 两端通用，最大点击区 44px 保留

## 实施方案（依赖顺序）

### 第 1 步：平台感知基础设施
1. 创建 `src/hooks/usePlatform.ts`，用 `matchMedia('(min-width: 1024px)')` 返回 `'mobile' | 'desktop'`
2. 在 `src/index.css` 里加 `.desktop-text` 类（正文 14px、行高 1.55）供桌面端收紧排版

### 第 2 步：Today 页面双布局
移动端（保留现有）：
```
[问候语 + 日期 + 进度环]
[今日课程卡片列表]
[今日待办分组]
[TodoEditor Sheet]
```

桌面端（2 列网格，左右各 max 360px）：
```
[问候语 + 大号进度环 左]  [今日待办（卡片样式） 右]
[今日课程（时间轴样式）左]  [番茄钟快捷入口       右]
```
实现方式：Today 组件内 `const platform = usePlatform()` → `if (platform === 'desktop') return <TodayDesktop />` 否则返回 `<TodayMobile />`

### 第 3 步：Focus 页面双布局
移动端（保留现有）：
```
[模式切换胶囊]
[240px 大环]
[状态文字]
[控制按钮组]
[今日统计卡片]
```

桌面端（左右分栏）：
```
[320px 大环居中]   [模式切换 + 控制按钮]
                   [今日统计（大数字 4 格）]
                   [今日番茄历史（时间线）]
```

### 第 4 步：Timetable 页面增强
- WeekGrid 桌面端：增大时间列（56px）、课程块内显示完整教师名 + 地点
- 桌面端右侧加 Today 面板（固定侧栏，今日课程时间轴 + 快速添加按钮）

### 第 5 步：Todos 页面双布局
移动端（保留现有）：
```
[标题 + 新建按钮]
[进行中列表]
[已完成列表]
```

桌面端（双栏）：
```
[左侧 200px 筛选栏：课程分组标签  +  优先级过滤]   [右侧卡片网格（2 列）]
```

## 实施策略：组件内分支 vs 独立组件

选择**组件内分支**（同一个文件），而非独立的 `TodayMobile.tsx` / `TodayDesktop.tsx`：
- 数据获取 / 状态 / 交互逻辑完全共用（hooks、queries、store）
- 只有 JSX 布局部分按 platform 拆分
- 避免 2 份文件同步维护同一业务逻辑的风险

```tsx
// Today.tsx 结构
export default function Today() {
  const platform = usePlatform()
  const { courses, todos, todaySessions, ...sharedLogic } = useSharedLogic()
  return platform === 'desktop'
    ? <TodayDesktop {...sharedLogic} />
    : <TodayMobile {...sharedLogic} />
}
```

## 验证

| 检查项 | 方法 |
|--------|------|
| 断点切换 | 浏览器 devtools 从 375px → 1024px 实时切换，无布局跳动 |
| 导航一致性 | 导航路径相同（/today、/focus 等），只是入口数量和形态不同 |
| 功能等价 | 同一份 seed 数据，两端都能看到课程/待办/番茄 |
| 交互完整性 | 移动端 Sheet、桌面端内嵌表单都能创建/编辑待办 |
| 构建 | `npm run build` 零错误 |

## 风险

| 风险 | 处理 |
|------|------|
| 媒体查询 resize 瞬间闪烁 | 只用 `matchMedia` + 首次渲染缓存，不做 SSR，影响极小 |
| 两套 JSX 分支容易漏改 | 数据逻辑提到共享 hook，分支只渲染 UI；后续改业务逻辑只改一处 |
| 桌面端布局太宽导致内容散 | 保持 max-width ≤ 720px（Today 2 列各 ≤ 360px），避免一屏铺满 |
| 移动端触摸目标被桌面端样式影响 | 44px min-h/min-w 全局保留在 Button 和可点击元素上 |
