# 大学生课程待办 App — 实施计划

## 1. 概述

构建一款面向大学生的「课表 + 待办 + 番茄钟 + 日记/复盘」一体化应用。核心闭环：

**导入课表 → 每日看到今天的课和待办 → 用番茄钟专注完成 → 打卡今日目标 → 晚上写日记 → 周末/月末自动汇总复盘**

### 功能清单

| 模块 | 内容 |
| --- | --- |
| 学段适配 | 首次启动选「大学 / 高中 / 初中」，驱动课表模型、字段可见性与文案差异 |
| 课表 | 学期设置、手动录入课程与上课时段、周视图、文本/截图导入 + 人工校对；支持「按周次」与「每周固定」两种排课模式 |
| 待办与作业 | 本课程 / 每周 / 当日 三种范围，今日聚合视图，**作业快捷录入与截止提醒** |
| 番茄钟 | 专注/短休/长休、与课程和待办关联、结束提醒、专注统计 |
| 日记 | 按日书写、心情、标签、Markdown、自动保存 |
| 总结 | 周总结 / 月总结，自动统计 + 模板化撰写 |
| 目标打卡 | 每日/每周/每月目标、连续天数、12 周热力图 |
| 倒数日 | 考试/DDL/生日/自定义，按剩余天数排序，可每年重复 |
| 日 / 周 / 月视图 | 统一的只读「计划」页，三种粒度浏览所有数据 |
| 桌面小组件 | 鸿蒙服务卡片（华为机）+ 安卓应用微件（荣耀机），共用同一份摘要数据 |
| 同步与备份 | 本地优先，邮箱登录后 Supabase 增量同步，JSON 导出/导入 |

**交付节奏建议**（范围已覆盖到初高中进阶功能，必须分批落地，否则迟迟用不上）：

| 批次 | 阶段 | 产出 |
| --- | --- | --- |
| 第一批：核心闭环 | 0–7 | 课表 + 待办 + 番茄钟 + 日记 + 周月总结，可日常使用 |
| 第二批：增强 | 8–12 | 云同步、目标打卡、倒数日、日周月视图、PWA |
| 第三批：多端 | 13–15 | 鸿蒙壳 HAP（华为）+ Android APK（荣耀）+ 双端桌面小组件 |

### 已确认的技术决策

| 决策项 | 选择 | 说明 |
| --- | --- | --- |
| 平台 | **三端共用一套代码**：响应式 PWA + 鸿蒙壳 HAP（华为）+ Android APK（荣耀） | 同一份 `dist` 产物分别壳化：Web 直接跑、鸿蒙用 ArkWeb 加载 rawfile（阶段 13）、安卓用 Capacitor 出 APK（阶段 14，荣耀机原生安装、华为机可经卓易通）。不做微信小程序 |
| 学段适配 | **大学 / 高中 / 初中三选一，一套代码** | 仅切换字段可见性、排课模式与文案，不为学段分叉业务逻辑（差异表见 §4.1） |
| 视觉风格 | **两端共用 §3 的设计 token** | 鸿蒙侧用 ArkUI 原生组件实现同一套色彩/间距/圆角，观感一致但不做像素级复刻 |
| 登录方式 | **v1 邮箱验证码登录；手机号仅作资料字段；第三方快捷登录延后** | 详见 §5；账号与登录身份解耦，后续加任何厂商登录都不用改数据结构 |
| 课表导入 | **手动录入 + 文本/截图智能识别 + 人工校对** | 文本用规则解析；截图用 Tesseract.js 浏览器内 OCR，再走同一套解析器，最后进入校对界面 |
| 数据存储 | **本地优先（IndexedDB/Dexie）+ Supabase 云同步** | 离线完全可用，登录后后台增量同步；无账号也可纯本地使用 |
| 后端接入时点 | **第 8 阶段（云同步）** | 阶段 0–7 全部在纯本地模式完成并完整可用，避免早期被后端配置卡住（配置 6 步见 §5.5） |
| 包管理器 | npm 10.9.7（已装 pnpm 缺失，统一用 npm） | Node v22.22.2，可直接用 Vite 6/7 |

### 当前状态

- `d:\develop\NoDelay` 为空目录，无 git、无 `package.json`，属于全新项目（从零搭建）。
- 环境：Windows + PowerShell 5，Node v22.22.2，npm 10.9.7。

---

## 2. 技术栈

| 层 | 选型 | 用途 |
| --- | --- | --- |
| 构建 | Vite + TypeScript | 开发/构建 |
| 框架 | React 18 + react-router-dom v6 | 路由与 UI |
| 样式 | Tailwind CSS + CSS 变量主题 | 移动优先响应式 |
| 状态 | Zustand（轻量全局：计时器、当前学期） | 避免过度设计 |
| 本地库 | Dexie + dexie-react-hooks | IndexedDB + `useLiveQuery` 响应式查询 |
| 云同步 | @supabase/supabase-js | Auth + Postgres + RLS |
| OCR | tesseract.js（chi_sim + eng） | 截图识别 |
| 日期 | date-fns（含 ISO 周） | 周次、周/月 key 计算 |
| 图标 | lucide-react | 统一图标 |
| PWA | vite-plugin-pwa | manifest + Service Worker 离线缓存 |
| 通知 | Notification API（Web）+ 页面内音频提醒 | 番茄钟结束提醒 |

> 不引入重型 UI 库（MUI/AntD），用手写组件 + Tailwind，保证移动端体积和交互一致。

---

## 3. 视觉设计方案（UI）

目标：**克制、留白、有呼吸感的「文具感」界面**，而不是信息密集的管理后台。参考气质：Things 3 的排版克制 + Notion Calendar 的周视图清晰度 + 苹果健康的大数字统计。所有页面必须共用同一套 token，禁止页面内写死颜色与间距。

### 3.1 设计原则

1. **一屏一件事**：今日页只回答「今天上什么课、要做什么」，其余信息收进二级页。
2. **颜色是信息，不是装饰**：只有课程色块和番茄钟状态允许出现彩色，其余全部中性灰。
3. **数字要显眼**：剩余时间、完成率用大号字重 + `tabular-nums`，避免跳字。
4. **动效只为反馈**：每次动效都对应一次状态变化，不做无意义入场动画。

### 3.2 色彩系统（CSS 变量，浅色/深色双套）

```css
:root {
  --bg: #FBFAF7;            /* 暖白，比纯白柔和，长时间看不刺眼 */
  --surface: #FFFFFF;
  --surface-2: #F4F3EF;     /* 次级填充：输入框、分段控件底 */
  --border: #E8E6E0;
  --text: #1B1B18;
  --text-muted: #6E6C65;
  --text-faint: #A3A199;
  --accent: #3F6B58;        /* 墨绿：主按钮、选中态、番茄专注环 */
  --accent-soft: #E9F0EC;
  --danger: #B4544A;        /* 逾期、放弃番茄 */
}
[data-theme="dark"] {
  --bg: #141416; --surface: #1C1C1F; --surface-2: #242428;
  --border: #2C2C31; --text: #EDEDEA; --text-muted: #9A988F; --text-faint: #6B6A64;
  --accent: #7BAE97; --accent-soft: #22302A; --danger: #D98274;
}
```

**课程色板（8 色，统一低饱和、同明度，保证并列时不打架）**：
苔绿 `#5C8A72`、雾蓝 `#6E8CA8`、陶土 `#B5795C`、藕紫 `#8C7CA0`、芥黄 `#C09A4E`、砖粉 `#B8787F`、青灰 `#6E8888`、杏橙 `#C08A5A`。

课程块着色规则固定为：**底色 = 课程色 12% 不透明度，左侧 3px 实色条，文字用课程色加深 20%**。深色模式下底色改用 20% 不透明度。绝不整块铺满纯色。

### 3.3 字体与排版

- 字族：`-apple-system, "PingFang SC", "HarmonyOS Sans SC", "Microsoft YaHei", system-ui, sans-serif`，不加载 Web 字体（首屏更快、中文不缺字）。
- 层级：
  - 页面标题 24px / 700 / 行高 1.3
  - 区块标题 13px / 600 / 字间距 0.04em / 颜色 `--text-muted` / 全大写式的小标签
  - 卡片标题 16px / 600；正文 15px / 400 / 行高 1.65
  - 辅助信息 13px / `--text-muted`
  - 番茄剩余时间 56px / 300 / `tabular-nums`
- 正文最大行长限制 34em（长文本不至于横跨整屏）。

### 3.4 间距、圆角、阴影

- 4pt 网格：间距只用 4 / 8 / 12 / 16 / 20 / 24 / 32。
- 页面左右内边距 16px（桌面端内容区居中，最大 720px）。
- 圆角：卡片 16px、按钮与输入框 12px、标签胶囊 999px、课程块 10px。
- 阴影两极：默认无阴影，仅靠 `1px solid var(--border)` 分层；浮层（底部抽屉/对话框）用 `0 8px 32px rgba(0,0,0,.10)`。
- 分隔：优先用间距而非分割线；必须分隔时用 `--border` 1px。

### 3.5 关键页面视觉稿描述

- **AppShell**：移动端底部 Tab 栏高 56px + 安全区内边距，5 个 Tab（今日 / 计划 / 专注 / 目标 / 更多），背景 `color-mix(in srgb, var(--surface) 88%, transparent)` + `backdrop-filter: blur(12px)`，上边框 1px。选中项图标填充 + 文字 `--accent`，未选中 `--text-faint`。桌面端转 220px 左侧栏，同一套图标与选中态。
- **今日页**：顶部问候语 + 日期；一块「今日进度」细环形（完成率）；「今日课程」按时间排序的横向卡片带时间轴竖线；「今日待办」为无边框列表项，左侧圆形勾选框，勾选时圆圈填充 + 标题划线（`transform: scaleX` 从左到右 240ms）。空状态：居中线性 SVG 插图 + 一句口语化文案 + 一个主按钮。
- **课表周视图**：顶部周次切换（`‹ 第 12 周 ›` + 「回到本周」胶囊），表头 7 列用「一二三四五六日」，左侧节次时间列宽 44px、字号 11px、颜色 `--text-faint`。网格线用极淡 `--border`，课程块间距 2px 造出「单元格被填色」的紧凑感。当天所在列整列加 `--accent-soft` 5% 的底色条以指示位置。当前时间显示一条红色 1.5px 横线。
- **番茄钟**：整页只三个元素——大环、状态文字、按钮组。环形用 SVG `stroke-dasharray`，粗细 8px、圆头、底环 `--surface-2`。运行时圆环有 ±1.5% 的极缓呼吸缩放（4s 一循环），暂停时静止。背景随模式微变：专注墨绿、短休雾蓝、长休藕紫，仅改环色不改页面底色。
- **日记**：月历紧凑网格，有日记的日期用 `--accent` 实心小圆点而非bolding数字；编辑器为大留白 textarea，无边框，只有一条底部细线；心情用 5 个可点击 SVG 表情，选中放大 1.1。
- **周/月总结**：顶部统计卡为 2×3 网格，每格「大数字 + 小标签」；统计数字用 `--accent`；正文区是分点模板，每点前有淡色序号。
- **目标打卡**：卡片 2 列网格，每张卡左上角是目标彩色圆点 + 名称，右上角细环显示本周进度，底部一行「连续 12 天」小字；已打卡状态下卡片底色变为该目标色 8% 并显示实心对勾。热力图格子 12px、间距 3px、圆角 3px，空状态用 `--surface-2`，有记录的按目标色深浅 4 档。
- **倒数日**：每张卡左侧一根 4px 竖色条，右侧大号天数（40px/300）+ 小字「天后」，无任何图表与进度条，靠留白撑住；已过期卡片整体降到 40% 不透明度并移到「已结束」。
- **桌面卡片**（阶段 15）：底色跟 `--surface`，圆角 16px，内容只用 3 层信息（日期 / 主数字 / 一行明细），不放按钮，避免与系统卡片样式冲突。

### 3.6 动效规范

| 场景 | 时长/曲线 |
| --- | --- |
| 按钮按下 | 120ms `transform: scale(.98)` |
| 勾选待办 | 240ms `cubic-bezier(.2,0,0,1)`：圆圈填充 + 标题划线 |
| 页面切换 | 180ms 淡入 + 上移 8px |
| 底部抽屉 | 260ms `cubic-bezier(.32,.72,0,1)` 上滑 + 蒙层淡入 |
| 番茄环进度 | 1s linear 跟随剩余时间 |
| 数字变化 | 200ms 淡入替换 |

统一写成 `index.css` 里的 `--ease` / `--dur` 变量与两三个 `@keyframes`，不引入动画库；`prefers-reduced-motion` 下全部降级为瞬时。

### 3.7 组件统一规则

- 一个 `Button` 承载 `primary / secondary / ghost / danger` 四态，尺寸 `sm / md / lg`，禁止页面里再手写按钮样式。
- 表单控件统一 `Field`：上方 13px 标签 + 12px 圆角输入框 + 下方 12px 错误提示；聚焦时边框变 `--accent` 并加 2px 同色 20% 外发光。
- 底部抽屉 `Sheet` 用于所有「新建/编辑」（课程、待办、心情、标签），避免移动端弹窗遮挡键盘。
- 空状态、加载骨架、错误态各只实现一次，全局复用。
- 所有可点击区域最小 44×44px，图标按钮加 `aria-label`，焦点态 `outline: 2px solid var(--accent)` + 2px offset。

### 3.8 验收标准（视觉）

抽出 5 张基准截图（今日 / 课表 / 番茄 / 日记 / 总结），在 375px、768px、1440px 与浅色/深色共 10 种组合下逐张比对，要求：
- 无横向滚动、无文字截断、无元素重叠；
- 所有颜色均来自 token，页面里不出现裸 `#` 色值；
- 正文文字对比度 ≥ 4.5:1（用浏览器对比度检测核对）；
- 相邻两屏的标题、间距、圆角完全一致。

> 执行阶段会调用 `uicraft` / `web-design` 技能补充细节规范，并用浏览器子代理截图做视觉走查。

---

## 4. 数据模型

本地 Dexie 与 Supabase 使用**同一套字段**，便于双向同步。

### 4.1 学期与课程

```ts
Semester { id, name, startDate /*YYYY-MM-DD 该学期第1周周一*/, totalWeeks, createdAt, updatedAt, deletedAt? }

Course {
  id, semesterId,
  name, teacher, color,          // color: 预设色板 key
  weekMode: 'byWeeks' | 'everyWeek',   // 大学多为 byWeeks；初高中多为 everyWeek
  createdAt, updatedAt, deletedAt?
}

// 一次上课安排（一门课可有多段）
CourseSession {
  id, courseId,
  dayOfWeek,                     // 1=周一 ... 7=周日
  startPeriod, endPeriod,        // 节次 1..12
  weeks,                         // number[] 具体周次，如 [1,2,3,5,6]；weekMode='everyWeek' 时忽略此字段
  location, teacher,
  createdAt, updatedAt, deletedAt?
}
```

**学段差异（一处设置，多处生效）**：`profile.stage = 'university' | 'senior' | 'junior'`。

| 表现 | 大学 | 高中 / 初中 |
| --- | --- | --- |
| 课表排课 | 默认 `byWeeks`，显示「第 N 周」与单双周选项 | 默认 `everyWeek`，不显示周次，只按星期排 |
| 学期设置 | 必须填开始日期与总周数 | 只需名称与起止日期，周次相关 UI 全部隐藏 |
| 新增课程表单 | 显示教师、教室、学分 | 隐藏学分，只留科目名与颜色 |
| 待办用词 | 「课程待办」 | 「作业」，并提供「一屏录多科」的快捷录入 |
| 总结统计 | 以课程与专注时长为主 | 以各科作业完成率与专注时长为主 |

### 4.2 待办（三种范围用同一张表）

```ts
Todo {
  id,
  courseId?,                     // 有值 = 归属某课程；null = 无课程归属
  title, note,
  scope: 'course' | 'weekly' | 'daily',
  // scope='course'  → 不绑定具体日期，只在课程详情/今日课程卡片下展示
  // scope='weekly'  → weekday(1..7) 每周重复
  // scope='daily'   → dueDate(YYYY-MM-DD) 指定当天
  weekday?,                      // scope='weekly' 时必填
  dueDate?,                      // scope='daily' 时必填
  dueAt?,                        // 可选，带具体时刻的截止时间（作业 DDL），ISO datetime
  remindAt?,                     // 可选的提醒时间；到期由 notify.ts 触发
  reminded: boolean,             // 已提醒标记，避免重复弹
  priority: 0 | 1 | 2,           // 低/中/高
  done: boolean, doneAt?,
  createdAt, updatedAt, deletedAt?
}
```

**今日待办聚合规则（实现要点）**：
`dueDate === today` ∪ (`scope==='weekly'` 且 `weekday===今日星期`) ∪ (`scope==='daily'` 且 `dueDate < today` 且未完成的逾期项)；课程待办(`scope='course'`)单独在「今日课程」区块下展示，不混入列表。

### 4.3 番茄钟

```ts
PomodoroSession {
  id, courseId?, todoId?,
  startedAt, plannedMinutes, actualMinutes,
  mode: 'focus' | 'shortBreak' | 'longBreak',
  completed: boolean, interrupted: boolean,
  createdAt, updatedAt, deletedAt?
}

PomodoroSettings {              // 单例，存 settings 表
  focusMinutes: 25, shortBreakMinutes: 5, longBreakMinutes: 15,
  longBreakInterval: 4, autoStartBreak: false,
  soundEnabled: true, notifyEnabled: true
}
```

### 4.4 日记与复盘

```ts
DiaryEntry {
  id, date /*YYYY-MM-DD, 唯一*/,
  content /*markdown 文本*/,
  mood?: 1..5, tags: string[],
  createdAt, updatedAt, deletedAt?
}

Review {                        // 周总结 / 月总结
  id,
  type: 'week' | 'month',
  periodKey,                    // '2026-W48' | '2026-12'
  content,                      // 用户撰写的总结
  stats,                        // 生成时快照的自动统计 JSON
  createdAt, updatedAt, deletedAt?
}
```

### 4.5 目标打卡与倒数日

```ts
Goal {
  id, title, icon, color,
  period: 'daily' | 'weekly' | 'monthly',
  targetCount,                  // daily 固定 1；weekly/monthly 为目标次数
  startDate, endDate?,          // endDate 为空 = 长期有效
  archived: boolean,
  createdAt, updatedAt, deletedAt?
}

GoalCheckin {
  id, goalId,
  date,                         // YYYY-MM-DD；同一 goalId+date 唯一
  count, note?,
  createdAt, updatedAt, deletedAt?
}

Countdown {
  id, title,
  targetDate,                   // YYYY-MM-DD
  kind: 'exam' | 'ddl' | 'birthday' | 'custom',
  repeatYearly: boolean,        // 生日类为 true；计算下次发生日期
  color, pinned: boolean, note?,
  createdAt, updatedAt, deletedAt?
}
```

派生规则（不落库，实时算）：
- 连续天数：从今天往前逐日检查 `GoalCheckin` 是否存在（`period='weekly'` 则按周聚合）。
- 倒数日剩余天数：`repeatYearly` 时把 `targetDate` 的月日套到今年，已过则套明年，再算差值。

### 4.6 Supabase 表

每张表镜像上述字段，额外加：`user_id uuid`、`updated_at timestamptz`、`deleted_at timestamptz null`。即业务表共 10 张：`semesters`、`courses`、`course_sessions`、`todos`、`pomodoro_sessions`、`diary_entries`、`reviews`、`goals`、`goal_checkins`、`countdowns`（外加 `profiles`、`user_identities`）。

- 所有表启用 **RLS**，策略统一为 `auth.uid() = user_id`（select/insert/update/delete）。
- 同步策略：**last-write-wins（按 `updated_at` 比较）+ 软删除**。
  - 本地表加 `dirty: 0|1`、`syncedAt` 字段（仅本地，不上云）。
  - 写入即 `dirty=1`；同步时先 push 所有 `dirty=1` 记录，再按 `updated_at > lastPullAt` 拉取并 merge（远端更新则覆盖本地，并把 `dirty=0`）。
  - 全量首次同步：拉取该用户所有未删除记录。

---

## 5. 认证与账号体系

### 5.1 先回答：手机品牌快捷登录是靠手机号绑定数据的吗？

**不是。** 需要区分三种完全不同的东西：

| 方式 | 技术本质 | 绑定主键 | 是否能拿到手机号 |
| --- | --- | --- | --- |
| 手机品牌账号登录（华为/小米/OPPO/vivo） | OAuth 2.0 / OIDC 授权 | 厂商返回的用户唯一标识（open_id / union_id 一类） | 只有额外申请「手机号获取」能力才会返回，属独立权限 |
| 运营商「本机号码一键登录」 | 运营商网关取号 | 手机号本身 | 是，直接取到号码 |
| 邮箱 / 短信验证码 | 验证码校验 | 邮箱地址 / 手机号 | 短信方式即手机号 |

结论：**品牌账号登录拿到的标识不是手机号**，同一用户换手机号仍是同一个人；真正的「靠手机号绑定」是运营商一键登录，需要付费通道，且主要在原生 App / 小程序环境可用。网页 PWA 里做运营商一键登录并不现实。

因此**不能把手机号当唯一主键**。正确做法是在 §5.2 中把「账号」和「登录身份」拆开。

> 关于各厂商 Web 端是否开放账号授权入口：官方文档未逐一核实，**需人工核实**（多数厂商账号 SDK 面向原生/鸿蒙应用）。这也是 v1 不做的原因之一，不是纯工作量问题。

### 5.2 账号模型（关键设计，避免以后返工）

```ts
// 云端：Supabase Auth 的 auth.users 即账号本体
Identity {                        // 新增表 user_identities
  id, userId,                     // userId → auth.users.id
  provider: 'email' | 'phone' | 'huawei' | 'xiaomi' | 'oppo' | 'vivo' | ...,
  providerUserId,                 // 邮箱地址 / 手机号 / 厂商 open_id
  isPrimary: boolean,
  createdAt, updatedAt
}

Profile {                         // 新增表 profiles：展示用资料
  id /* = auth.users.id */, nickname, avatarUrl,
  phone?, school?, createdAt, updatedAt
}
```

- 一个 `user` 可绑定 N 个 `identity`；手机号只是其中一个可选身份，不是主键。
- 所有业务数据统一用 `user_id` 外键，**永远不存手机号/邮箱作为关联键**。
- 本地 Dexie 只缓存 `profile` 与 `currentUserId`，未登录时 `userId = 'local'`，登录后提供「把本地数据并入账号」的一次性合并流程。

### 5.3 v1 实现范围（已确认）

1. **邮箱验证码登录**：Supabase Auth 内置能力，后台开启 Email provider 即可，无需第三方服务。
2. **手机号**：作为 `profile.phone` 资料字段，可填写、可展示、可在设置页「绑定」，但**不发送短信**。
3. **第三方快捷登录（微信/QQ/支付宝/华为等）**：v2 再做。设置页保留入口但不显示（不造假按钮），仅预留 `Identity.provider` 枚举与 `sync/auth` 的 provider 分发函数。
4. **无账号模式**：默认可直接使用，全部数据在本地；设置页顶部提示「登录后可多设备同步」，不强制。

### 5.4 第三方登录的阻塞条件（写清原因，避免后期返工）

| 渠道 | 卡点 | 结论 |
| --- | --- | --- |
| 微信网站应用登录 | 需注册微信开放平台开发者账号并拥有**已审核通过的网站应用**；社区答复称开放平台主体不支持个人类型（**该条为社区答复，需以后台实际申请页为准**） | v2，需你确认主体资质 |
| 微信内置浏览器的网页授权 | 官方文档明确「网页授权仅支持**已认证的服务号**」 | 个人无法使用 |
| 微信小程序内嵌网页 | 官方文档明确「内嵌网页能力**暂不开放给个人类型账号**」，且业务域名需 ICP 备案 | **已排除，故不做小程序** |
| 支付宝 | 需开放平台创建应用并审核 | v2 |
| 华为/小米/OPPO/vivo 账号 | 账号 SDK 主要面向原生/鸿蒙应用；Web 端 OAuth 能力官方文档未核实 | v2，且需逐家核实 |

> 除「微信网页授权仅限已认证服务号」「小程序内嵌网页不对个人开放」两条有官方文档明确说明外，其余为主体资质与平台政策问题，**需人工在对应开放平台核实**，我不做推断。

### 5.5 Supabase 后端接入时点与配置步骤

**接入时点：第 8 阶段（云同步），即功能全部完成之后的最后一块。** 阶段 0–7 完全跑在本地 IndexedDB 上，功能已经完整可用；后端只在最后叠加同步能力。这样做的原因：

- 本地优先是本项目架构前提，业务代码从一开始就不依赖网络；
- 你会先得到一个能用的 App，而不是先花时间配云端；
- 早期没有 key 也不会阻塞开发（缺 env 时自动降级纯本地）。

**配置步骤（共 6 步，全部在网页控制台完成）**

1. 打开 supabase.com 注册并新建项目（有免费额度），记录 **Project URL** 与 **anon public key**（Project Settings → API）。
2. 项目根目录新建 `.env.local`：

```bash
VITE_SUPABASE_URL=https://<你的项目ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon public key>
```

3. 在 Supabase 的 SQL Editor 执行本仓库的 `supabase/migrations/001_init.sql`（建表 + RLS + 索引 + `updated_at` 触发器）。
4. Authentication → Providers → 确认 **Email** 已启用；Authentication → URL Configuration 添加 `http://localhost:5173` 和后续线上域名。
5. `src/sync/supabaseClient.ts` 读取 env：变量缺失则 `enabled = false`，全站静默降级为纯本地模式，不弹错误。
6. 重启 `npm run dev`，设置页出现登录入口；用邮箱收验证码登录后即可同步。

**如果你以后想加手机号短信登录**：需在 Authentication → Providers → Phone 里配置官方支持的短信服务商之一（Twilio / Twilio Verify / Vonage / MessageBird / TextLocal 等，见 Supabase 官方 Phone Auth 文档），注册对应账号并承担短信费用；国内号码送达率需实测。在完成这步之前，手机号只作为资料字段，不发送任何短信。

---

## 6. 目录结构

```
d:\develop\NoDelay\
├─ public\
│  ├─ icons\                     # PWA 图标 192/512
│  └─ fonts\                     # 可选：本地中文字体子集
├─ src\
│  ├─ main.tsx
│  ├─ App.tsx                    # 路由表
│  ├─ index.css                  # Tailwind + 主题变量
│  ├─ db\
│  │  ├─ schema.ts               # Dexie 表定义与版本
│  │  ├─ seed.ts                 # 示例学期/课程（首次启动）
│  │  └─ repositories\
│  │     ├─ semesterRepo.ts
│  │     ├─ courseRepo.ts
│  │     ├─ todoRepo.ts
│  │     ├─ pomodoroRepo.ts
│  │     ├─ diaryRepo.ts
│  │     ├─ reviewRepo.ts
│  │     ├─ goalRepo.ts
│  │     └─ countdownRepo.ts
│  ├─ stores\
│  │  ├─ useAppStore.ts          # 当前学期、主题
│  │  └─ useTimerStore.ts        # 番茄钟计时状态（含 tick）
│  ├─ lib\
│  │  ├─ date.ts                 # 第几周、ISO 周key、月key
│  │  ├─ periods.ts              # 节次 ↔ 时间映射（可在设置中配置）
│  │  ├─ timetableParser.ts      # 文本 → SessionCandidate[]
│  │  ├─ ocr.ts                  # tesseract 封装
│  │  ├─ notify.ts               # Notification + 音频
│  │  ├─ widgetBridge.ts         # 鸿蒙小组件摘要推送（阶段 15）
│  │  └─ exporter.ts             # JSON 备份导出/导入
│  ├─ sync\
│  │  ├─ supabaseClient.ts
│  │  ├─ auth.ts                 # 邮箱 OTP 登录/登出
│  │  └─ syncEngine.ts           # push/pull/merge + 冲突处理
│  ├─ pages\
│  │  ├─ Today.tsx               # 今日：课程卡片 + 待办 + 番茄入口
│  │  ├─ Timetable.tsx           # 周课表网格
│  │  ├─ CourseDetail.tsx        # 课程详情 + 本课程待办 + 专注统计
│  │  ├─ Todos.tsx               # 全部待办（按 课程/每周/当日 分组筛选）
│  │  ├─ Planner.tsx             # 日 / 周 / 月统一视图
│  │  ├─ Goals.tsx               # 目标打卡
│  │  ├─ Countdown.tsx           # 倒数日
│  │  ├─ Focus.tsx               # 番茄钟
│  │  ├─ Diary.tsx               # 日记列表 + 日历选择
│  │  ├─ DiaryEdit.tsx           # 单日编辑
│  │  ├─ Review.tsx              # 周/月总结
│  │  ├─ ReviewEdit.tsx          # 总结撰写 + 自动统计卡片
│  │  ├─ Import.tsx              # 课表导入向导（3 步）
│  │  └─ Settings.tsx            # 学期/节次/番茄/账号同步/备份
│  └─ components\
│     ├─ layout\AppShell.tsx     # 移动底部 Tab / 桌面侧边栏
│     ├─ ui\                     # Button/Sheet/Dialog/EmptyState/Field...
│     ├─ todo\TodoItem.tsx, TodoEditor.tsx, TodoList.tsx
│     ├─ course\CourseCard.tsx, SessionEditor.tsx
│     ├─ pomodoro\TimerRing.tsx, SettingsPanel.tsx
│     ├─ goal\GoalCard.tsx, Heatmap.tsx
│     ├─ countdown\CountdownCard.tsx
│     ├─ planner\MonthGrid.tsx, DayTimeline.tsx, WeekColumns.tsx
│     └─ timetable\WeekGrid.tsx, WeekSwitcher.tsx
├─ supabase\
│  └─ migrations\001_init.sql    # 建表 + RLS + 索引
├─ harmony\                      # 阶段 13 由 DevEco Studio 创建的鸿蒙工程（仅在鸿蒙壳阶段存在）
│  └─ entry\src\main\resources\rawfile\   # 存放 npm run build 产出的 dist 内容
├─ android\                      # 阶段 14 备选方案才生成（cap add android）
├─ .env.local                    # VITE_SUPABASE_URL / ANON_KEY（不入库）
├─ index.html
├─ vite.config.ts
├─ tailwind.config.js
└─ package.json
```

---

## 7. 分阶段实施

### 阶段 0：脚手架与基础布局
- `npm create vite@latest . -- --template react-ts`，安装依赖：`react-router-dom zustand dexie dexie-react-hooks date-fns lucide-react @supabase/supabase-js tesseract.js`，开发依赖：`tailwindcss postcss autoprefixer vite-plugin-pwa -D`。
- 配置 Tailwind + `index.css`：**先落地 §3.2 的色彩/字体/圆角/间距 token 与 §3.6 的动效变量**，再写任何组件；`tailwind.config.js` 中把 token 映射成 `bg-surface`、`text-muted`、`rounded-card` 等具名 class，页面里禁止出现裸色值。
- 先做 `/design` 原型页（临时路由，验收后移除）：一次性铺出 Button 四态、Field、Sheet、卡片、课程色块 8 色、空状态、骨架屏，作为后续所有页面的唯一视觉参照。
- 执行时调用 `uicraft` / `web-design` 技能细化组件规范与排版细节。
- `AppShell`：移动端底部 5 Tab（**今日 / 计划 / 专注 / 目标 / 更多**），按 §3.5 做毛玻璃底栏与选中态；桌面 ≥1024px 转为 220px 左侧边栏并展开全部入口（课表、待办、日记、总结、倒数日、设置）；内容区移动端 16px 边距、桌面最大 720px 居中。
- `App.tsx` 建立全部路由骨架（先用占位页），保证导航可用。
- **首次启动的学段选择**（`OnboardingStage`）：三张卡片「大学 / 高中 / 初中」写入 `profile.stage`，随后整个 App 的字段可见性与文案按 §4.1 的差异表切换；设置页可随时修改，修改只影响展示，不改已有数据。

### 阶段 1：本地数据层
- `db/schema.ts` 定义 6 张表 + 复合索引：
  - `todos: 'id, courseId, scope, dueDate, weekday, done, updatedAt, dirty'`
  - `courseSessions: 'id, courseId, dayOfWeek, [courseId+dayOfWeek]'`
- 各 repo 统一暴露 `create/update/softDelete/list/query`，写操作自动写入 `updatedAt` + `dirty=1`。
- `seed.ts`：首次启动创建一个默认学期（本周一为第 1 周，20 周）+ 3 门示例课程，让界面不空。
- 统一 `useLiveQuery` 的 hook 封装（如 `useTodayTodos()`、`useWeekSessions(week)`）。

### 阶段 2：课表（手动录入 + 周视图）
- `Settings` 内可配置学期开始日期、总周数、节次时间表（默认第 1 节 08:00 起，每节 45 分钟）。
- `CourseDetail` / `SessionEditor`：新建课程（名称/教师/颜色 + 学段相关字段）+ 添加上课时段（星期、起止节、周次多选，提供「1-16 周」「单周」「双周」「自定义」快捷选择）。
- **排课模式**：`weekMode='everyWeek'` 的课程不显示周次选择器，周视图里任何一周都显示；`byWeeks` 才按 `weeks.includes(currentWeek)` 过滤。
- `WeekGrid`：CSS Grid 7 列 × 节次行，课程块按 `weeks.includes(currentWeek)` 过滤显示，点击进入课程详情。`WeekSwitcher` 支持上一/下一周与回到本周。
- 非本周课程灰显开关（默认关闭）。

### 阶段 3：课表导入向导（`/import`）
三步式 `Import.tsx`：
1. **输入**：两个 Tab ——「粘贴文本」文本域、「上传截图」`<input type=file accept="image/*">`。
2. **解析**：截图先经 `lib/ocr.ts`（Tesseract.js，`chi_sim+eng`，显示进度条），文本交给 `timetableParser.ts`。
3. **校对**：解析结果渲染成可编辑表格（课程名/星期/节次/周次/地点），可逐行修改/删除/新增，确认后批量写入 `courses` + `courseSessions`。
- `timetableParser.ts` 采用**可追加的规则集**：按行切分 → 识别「星期X/周X」→ 识别节次区间（`1-2节`、`第3-4节`）→ 识别周次（`1-16周`、`1-8,10-16周`、`单周`/`双周`）→ 剩余片段作为课程名/地点。
- OCR 与解析结果**一律进入校对环节**，不做静默直写。

### 阶段 4：待办系统
- `TodoEditor`：标题、备注、优先级、范围三选一（本课程 / 每周 / 当日），随范围动态展示课程选择、星期选择、日期选择。
- `Today.tsx`：
  - 「今日课程」区：今天要上的课（含时间、地点），每张卡片下挂该校 `scope='course'` 的待办，可直接勾选/添加。
  - 「今日待办」区：按 §4.2 聚合规则合并 weekly + daily + 逾期项，逾期项红色标记。
  - 顶部进度条：今日完成数 / 总数。
- `Todos.tsx`：全部待办，`全部 / 本课程 / 每周 / 当日` 分段筛选 + 按课程分组折叠。
- 勾选动画 + 已完成可撤销（Undo toast）。
- **作业模式（初高中）**：`/todos?mode=homework` 提供「一屏录多科」——按科目分组的行内输入，一次可录语文/数学/英语等多条当日作业；每条可选填 `dueAt` 截止时刻。
- **截止提醒**：`dueAt` 与 `remindAt` 由 `lib/notify.ts` 统一调度（页面存活时用 setTimeout，配合回前台补算）；到点发通知，置 `reminded=true` 防重复。

### 阶段 5：番茄钟
- `useTimerStore`：`status: idle|running|paused|finished`、`remainingSec`、`mode`、`round`；用 `setInterval(1000)` + 基于 `endsAt` 时间戳计算，避免后台标签页漂移。
- `TimerRing`：SVG 环形进度，中心显示剩余时间；大号 开始/暂停/放弃 按钮。
- 关联：开始前可选择「关联课程」和「关联待办」，完成后写入 `pomodoroSessions`；若关联的待办勾选完成，今日待办联动。
- 设置面板：专注/短休/长休时长、长休间隔、自动开始、声音、桌面通知。结束提醒用 `notify.ts`（Notification + WebAudio 提示音，无需音频文件）。
- `Focus.tsx` 底部显示今日专注次数/总分钟数与本周柱状统计（纯 CSS 实现）。

### 阶段 6：日记
- `Diary.tsx`：月历视图，有日记的日期打点；下方按日期倒序列出卡片（日期 + 心情 emoji + 摘要）。
- `DiaryEdit.tsx`：单日编辑，textarea 支持简单 Markdown 预览切换、心情 5 档、标签输入（回车添加）；自动保存（debounce 800ms）+ 手动保存按钮。
- 当天没写日记时，`Today` 页底部出现「写今天的日记」引导卡片。

### 阶段 7：周总结 / 月总结
- `Review.tsx`：Tab 切换「周总结 / 月总结」，列表展示已有复盘卡片（periodKey + 完成率 + 摘要）。
- `ReviewEdit.tsx`：
  - 顶部**自动统计卡片**（只读，由 `stats` 快照生成）：本周/本月课程数、待办完成率、逾期数、番茄次数与总时长、日记篇数、心情均值。
  - 下方正文 textarea（可携带模板大纲：本周完成 / 遇到的问题 / 下周计划）。
  - 「生成占位草稿」按钮：把统计数字填进模板，用户再补充。
- `lib/date.ts` 提供 `getISOWeeksInMonth`、`weekKeyOf(date)`、`monthKeyOf(date)`、`rangeOfWeek/ rangeOfMonth`。

### 阶段 8：云同步与备份
- `supabase/migrations/001_init.sql`：建 7 张业务表 + `profiles` + `user_identities`，加 `updated_at` 触发器、RLS 策略（`auth.uid() = user_id`）与 `(user_id, updated_at)` 索引。
- `auth.ts`（范围严格按 §5.3）：**只实现邮箱验证码登录**、会话持久化、登出；手机号作为 `profile.phone` 资料字段可编辑，不触发短信；第三方 provider 只保留分发函数与枚举占位，不出现按钮。
- `syncEngine.ts`：`syncNow()` = push dirty → pull since lastPullAt → merge；页面 `visibilitychange`/手动按钮/每 60s 触发；同步状态指示器（已同步/同步中/离线/错误）。
- `Settings` 提供：登录/登出、立即同步、上次同步时间、**导出 JSON 备份**、**从 JSON 导入**（导入前二次确认，选择合并或覆盖）。
- 未配置 `VITE_SUPABASE_URL/ANON_KEY` 时，同步模块静默降级为「纯本地模式」，界面显示为离线可用，不报错。

### 阶段 9：目标打卡

- `Goals.tsx`：卡片网格（移动端 2 列 / 桌面 3 列）。每张卡显示目标图标与名称、今日是否已打卡（实心圆点）、连续天数、本周完成率细环。
- 交互：点击卡片即打卡（120ms 填充动效 + 可撤销 toast）；长按进入详情看**近 12 周热力图**（GitHub 贡献图样式，格子 12px）。
- 目标类型：`每日` / `每周 N 次` / `每月 N 次`；支持设定起止日期或长期有效；可归档。
- 统计：当前连续天数（streak）、最长连续、本月完成率。
- 与待办的关系：**保持独立**，目标不生成待办——避免两套概念互相污染（这是有意的设计取舍）。

### 阶段 10：倒数日

- `Countdown.tsx`：卡片列表按剩余天数升序，主视觉是「大字天数 + 小字单位」，例如 `23 天`。
- 类型：考试 / DDL / 生日 / 自定义；生日类支持每年重复。可置顶、设颜色、写备注。
- 已过去的事件自动折行到「已结束」分组，不删除。
- `Today` 页顶部出现「最近一个倒数日」条（仅 30 天内的才显示，避免噪音）。

### 阶段 11：日 / 周 / 月视图（统一「计划」页）

新增 `Planner.tsx`，三种粒度切换，作为**只读聚合浏览**入口；课表页仍保留用于编辑。

| 视图 | 内容 |
| --- | --- |
| 日 | 时间轴：当天课程（按节次时间）+ 待办 + 已完成番茄记录 + 当天日记入口 + 打卡状态。可左右滑切换前一天/后一天 |
| 周 | 7 列 × 时段网格：课程块 + 待办条叠加；顶部一行汇总（本周待办完成率 / 专注总时长 / 打卡次数） |
| 月 | 月历网格，每格用三个小标记表示：待办完成比（细环）、有日记（圆点）、打卡（实心点）；有倒数日的日期加角标。点某天下钻到日视图 |

实现要点：
- 抽三个聚合 hook：`useDayData(date)` / `useWeekData(weekStart)` / `useMonthData(month)`，全部基于 `useLiveQuery` 组装，页面不直接查表。
- 月历组件与日记页复用同一个 `MonthGrid`，通过 `renderCell` 插槽区分渲染内容。
- 视图粒度用 URL query（`?view=month&date=2026-12-01`）保存，刷新不丢。

### 阶段 12：PWA 与打磨
- `vite-plugin-pwa`：`registerType: 'autoUpdate'`、manifest（名称「课表待办」、standalone、主题色、192/512 图标）、运行时缓存静态资源与字体。
- 移动端安全区适配（`env(safe-area-inset-bottom)`）、iOS 输入框缩放规避（`font-size >= 16px`）、暗色模式跟随系统（用 §3.2 的 `[data-theme="dark"]` 变量，不写第二套样式）。
- 全局空状态、加载骨架、错误边界。
- 可访问性：所有可点击元素 `aria-label`、焦点可见、对比度达标。
- **视觉终验**：按 §3.8 拍 5 页 × 3 断点 × 深浅色共 10 种组合截图逐张比对，修掉所有不齐、挤压、颜色越界问题；确认 `prefers-reduced-motion` 下降低正常。移除临时 `/design` 路由。

### 阶段 13：鸿蒙 App 壳（DevEco Studio + ArkWeb 加载 H5）

**思路**：业务代码仍是阶段 0–9 那套 React 产物，鸿蒙侧只做一个「壳」——用 `Web` 组件加载打包进 `rawfile` 的 `index.html`，再用 JS Bridge 接几个原生能力。这样 Web / PWA / 鸿蒙三端共用同一套逻辑，同时拿到真正的系统通知。

#### 13.1 前置改造（在 Web 工程里做，三处）

1. `vite.config.ts` 设 `base: './'`——`rawfile` 下不能用 `/assets/...` 绝对路径。
2. 路由改用 `HashRouter`——本地资源页面走 `#` 路由；官方 API 文档说明带 `#` 的 URL 需用 `resource://rawfile/` 前缀，避免 `#` 之后被当作锚点截断。
3. `lib/notify.ts` 补一个分支：检测到鸿蒙 Bridge 对象时调原生通知，否则用 Web Notification。

#### 13.2 鸿蒙工程步骤

1. DevEco Studio 新建 **Empty Ability** 工程，目录放 `D:\develop\NoDelay\harmony`（不要建在 C 盘）。
2. `npm run build`，把 `dist/` 全部拷到 `harmony/entry/src/main/resources/rawfile/`。
3. 页面用 `Web({ src: $rawfile('index.html'), controller })` 加载。
4. **必须显式打开 Web 组件的存储开关**：官方 Web 组件属性含 `domStorageAccess`（localStorage）、`databaseAccess`、`fileAccess`，默认关闭，不开会导致本地数据写不进去。开完立刻验证「写一条待办 → 杀进程 → 重开是否还在」。
5. 用 `javaScriptProxy` 注册 Bridge，先提供两个方法：
   - `notify(title, body)` → 调 `@kit.NotificationKit` 发系统通知（番茄钟结束）
   - `ocr(imageBase64)` → 调 Core Vision Kit 通用文字识别（可选优化）
6. 签名：DevEco 里「自动签名」登录华为账号即可。
7. `Build > Build Hap(s)` 出包，安装到手机验证。

#### 13.3 与 Capacitor APK 方案的关系（二选一）

| | 鸿蒙壳 HAP | Capacitor APK |
| --- | --- | --- |
| 运行方式 | 系统原生应用（华为机） | 安卓原生安装（荣耀机）；华为机需容器 |
| 稳定性 | 系统级 | 荣耀机系统级 |
| 环境成本 | DevEco Studio（已有） | 需装 Android SDK（体积大，装 D 盘） |
| 原生能力 | 通知、OCR、关系型数据库 | 通知、微件 |

**结论：鸿蒙壳 HAP 与 Android APK 并行做，分别覆盖华为机与荣耀机，共用同一份 `dist`。**

#### 13.4 先做技术验证（spike），再全量投入

以下 4 点必须先在真机跑通，任何一个不通过立即改路线：

1. **IndexedDB 在 ArkWeb 内是否可靠持久化**（最关键）。若不可靠，降级方案是 H5 只做 UI、数据经 Bridge 落到鸿蒙 `relationalStore`——属方案级变更，必须在阶段 13 开头就验证。
2. **Tesseract.js（WASM）能否在 ArkWeb 内运行**。若不支持，截图 OCR 改走 Bridge 调 Core Vision Kit（官方提供通用文字识别，对成像质量有建议要求，需实测精度）。
3. **H5 的 `setInterval` 在后台/熄屏时是否被挂起**。若被挂起，番茄钟改为「记录 `endsAt` 时间戳 + 回前台按时间差补算」，保证时长统计不丢。
4. **HashRouter 在 `resource://rawfile/` 下的跳转与系统返回键行为**。

### 阶段 14：Android APK（Capacitor，荣耀畅玩20 直接安装）

**不再是备选**：荣耀畅玩20 是 Android 10 + Magic UI 4.0（荣耀官网与 ZOL 参数页一致），可直接安装 APK，无需卓易通。与阶段 13 的鸿蒙壳**并行交付、共用同一份 `dist` 产物**。

**所有安卓工具链一律装 D 盘**，路径见 §9.2。

1. `npm i @capacitor/core @capacitor/android @capacitor/local-notifications`，`npm i -D @capacitor/cli`。
2. `npx cap init 课表待办 com.nodelay.course --web-dir=dist`。
3. `npm run build; npx cap add android; npx cap sync android`。
4. `lib/notify.ts` 增加 Capacitor 分支用 `LocalNotifications`；`AndroidManifest.xml` 加 `POST_NOTIFICATIONS` 权限。
5. `cd android; .\gradlew assembleDebug`，产物 `android\app\build\outputs\apk\debug\app-debug.apk`。
6. 用数据线或本地 HTTP 传到荣耀机安装（设置里允许「安装未知来源应用」）。

**Android 10 / 低配机的额外约束**：

- 荣耀畅玩20 出厂为 Android 10，WebView 版本可能偏旧，**先更新系统 WebView 或 Chrome** 再压测 PWA 与 IndexedDB 行为。
- 该机内存与 CPU 偏弱，Tesseract.js 中文 OCR 可能耗时明显，**在此机型上实测耗时**；超时或卡顿则在此机型隐藏截图识别入口，只保留文本粘贴导入（按设备能力降级，而不是砍功能）。
- Capacitor 的 `minSdkVersion` 需覆盖 API 29（Android 10），添加工程后确认 `android/variables.gradle` 里的 `minSdkVersion` 不高于 29。

约束：华为机上若也装这个 APK，仍需卓易通，容器内表现需实测；荣耀机为原生安装，不受此影响。

### 阶段 15（可选）：桌面小组件（鸿蒙卡片 + 安卓微件）

各平台机制不同，按平台对照如下：

| 平台 | 官方机制 | 本项目 | 说明 |
| --- | --- | --- | --- |
| 鸿蒙（华为） | ArkTS 服务卡片（`FormExtensionAbility` + `form_config.json`） | **做** | 阶段 13 的 HAP 里实现 |
| Android（荣耀） | 应用微件（`RemoteViews`，或 Compose 的 Glance） | **做** | 阶段 14 的安卓工程里实现 |
| Windows 11 | 小组件面板（Windows App SDK） | 不做 | 与「手机上看课表」无关 |
| iOS | WidgetKit | 不做 | 无 iOS 设备，且需 Mac + Xcode |
| Web / PWA | 无稳定标准 | **不能做** | 浏览器侧小组件仍在实验阶段，建议按目标浏览器版本核实 |

两端卡片**共用同一套规格与同一份摘要数据**，只是渲染层不同：

| 规格 | 内容 |
| --- | --- |
| 2×2 | 今日概览：日期、今日课程数、待办完成比环形、最近倒数日 |
| 2×4 | 今日课程表：按时间列出今天 3–5 节课，含时间与地点 |
| 1×2 | 倒数日：最近一个事件的天数 |

数据链路：

- **鸿蒙**：H5 数据变更时通过 Bridge 把摘要写入 `preferences`，`FormExtensionAbility` 读取渲染。官方文档说明该进程不常驻，回调结束后约 10 秒退出，不能跑长任务；复杂逻辑拉起主应用后用 `updateForm` 刷新。
- **Android**：在 Capacitor 里写一个轻量插件，把同一份摘要写入 `SharedPreferences`（并可 `sendBroadcast` 触发刷新）；微件 `AppWidgetProvider` 读 `SharedPreferences` 渲染 `RemoteViews`。数据变更时调插件推送，另加每日 0 点刷新。
- 两端摘要结构完全一致：`{ date, courseCount, todoDone, todoTotal, courses: [{name, start, end, location}], nearestCountdown }`。

风险（需实测）：
- 鸿蒙：ArkWeb 与卡片进程是否共享同一份 `preferences` 需实测；不通过则卡片降级为只显示倒数日。
- Android：`SharedPreferences` 跨进程读取在部分定制系统上可能不可靠，需在 Magic UI 4.0 上实测；不通过则改用 ContentProvider 或直接走插件随包提供的只读副本。
- 该阶段可选，不影响 App 主体功能。

---

## 8. 关键实现约定

1. **所有删除都是软删除**（`deletedAt`），列表查询统一加 `deletedAt == null` 过滤，保证同步可传播删除。
2. **时间一律用 ISO 字符串**存储（`YYYY-MM-DD` / ISO datetime），避免时区漂移；「今天」由本地时区计算。
3. **周次计算**以 `semester.startDate` 为第 1 周周一，`week = floor((today - startDate)/7)+1`。
4. **解析器与同步引擎写成纯函数/独立模块**，不依赖 React，便于单测与后续复用。
5. 不引入后端自建服务；除 Supabase 外无其他网络依赖（OCR 模型首次加载后由 Service Worker 缓存）。

---

## 9. 开发环境与真机调试（一台电脑 + 两台手机）

一台 Windows 电脑、一台华为手机（鸿蒙）、一台荣耀畅玩20（Android 10）。两台手机分属不同系统，正好覆盖「鸿蒙原生」与「安卓原生」两条交付路径，调试链路必须提前定清楚。

### 9.1 调试链路

| 场景 | 命令 / 做法 |
| --- | --- |
| 电脑上开发 | `npm run dev` → `http://localhost:5173` |
| 手机同 Wi-Fi 访问 | `vite --host` 启动后，手机浏览器打开 `http://<电脑内网IP>:5173` |
| 生产构建自检 | `npm run build` → `npm run preview` |
| 华为机装鸿蒙壳（阶段 13） | DevEco Studio `Build Hap(s)` → 安装到手机 |
| 荣耀机装安卓包（阶段 14） | `app-debug.apk` 直接安装（允许未知来源） |
| 华为机装安卓包（可选） | 同一 APK 经卓易通安装 |

**必须知道的限制**：Service Worker / PWA 安装要求安全上下文，只有 `localhost` 或 `https://` 生效。用 `http://192.168.x.x` 打开时浏览器不会注册 Service Worker，「添加到主屏幕」也不会具备离线能力。

所以分两档测：

- **日常功能调试**：局域网 `http://<电脑IP>:5173` 就够，不影响除 PWA 安装外的任何功能。
- **测 PWA 安装 / 离线**：需要 https 地址，二选一——
  - `@vitejs/plugin-basic-ssl` 或 mkcert 生成自签证书（手机需手动信任，略麻烦）；
  - 更省事：用 Cloudflare Tunnel / localtunnel 把 `localhost:5173` 映射成临时 https 域名。

**关于两台手机的形态**：

1. **鸿蒙原生壳 HAP（阶段 13，华为机）**：你电脑上已有 DevEco Studio，成本最低、运行在系统层最稳，还能用系统通知和 Core Vision Kit OCR。业务代码复用 Web 版。
2. **Android APK（阶段 14，荣耀机）**：荣耀畅玩20 是 Android 10，APK 可直接安装，不需要容器。这是最接近"普通安卓 App"的形态。
3. **PWA**：两台机器都能用浏览器打开后「添加到桌面」。零安装、随时更新，既是快速验证手段，也是电脑/平板上的统一入口。
4. **华为机跑 APK（可选）**：HarmonyOS NEXT 已移除 AOSP 兼容层、系统本身只支持鸿蒙原生应用（HAP），所以华为机装 APK 只能靠卓易通这类容器——容器内表现需实测，仅作为兜底。

**上真机前的习惯**：先 `npm run build` 通过再上手机，避免 dev 模式热更新的偶发空白被误判成 bug。

### 9.2 磁盘分配（C 盘空间不足，全部落 D 盘）

鸿蒙与安卓工具链都是空间大户，必须从第一步就改路径，否则会默认写满 C 盘。

| 内容 | 放到哪里 | 怎么设 |
| --- | --- | --- |
| DevEco Studio（你已装） | 先确认它在 D 盘 | 打开 DevEco Studio → 设置里查看 SDK 路径；若落在 C 盘，迁到 D 盘后在设置中改指向 |
| HarmonyOS SDK | 建议 `D:\dev\HarmonyOS\Sdk` | 以 DevEco Studio 的 SDK 设置页为准，该页可直接改路径 |
| ohpm / hvigor 缓存 | 建议 `D:\dev\ohpm`、`D:\dev\hvigor` | 默认缓存位置与可配置项**需在 DevEco/ohpm 官方文档核实**，以实际设置项为准 |
| Android Studio 安装包 | `D:\dev\downloads\` | 下载时另存，别用浏览器默认下载目录 |
| Android Studio 本体 | `D:\dev\Android\AndroidStudio` | 安装向导第一屏手动改路径 |
| Android SDK | `D:\dev\Android\Sdk` | 首次启动向导里改 SDK Location；后续可在 `android/local.properties` 写 `sdk.dir=D:/dev/Android/Sdk` |
| JDK | 不用单独装 | Capacitor 官方环境文档说明 Android Studio 会自动安装合适的 JDK，随它一起装在 D 盘即可 |
| Gradle 依赖缓存 | `D:\dev\gradle` | 设用户环境变量 `GRADLE_USER_HOME=D:\dev\gradle`；不设会默认写到 `C:\Users\你\.gradle` |
| 模拟器镜像（AVD） | 不装 | 直接用真机 + 卓易通，省掉最大的一块空间 |
| 构建临时目录 | `D:\dev\tmp` | 构建前在会话里设 `$env:TEMP='D:\dev\tmp'; $env:TMP='D:\dev\tmp'` |
| npm 缓存 | 已在 D 盘 | 用 `npm config get cache` 确认；若指向 C 盘则 `npm config set cache D:\dev\npm-cache` |
| 项目与产物 | `D:\develop\NoDelay` | 保持现状 |

**更省空间的做法（可选）**：如果不需要 IDE 图形界面，可以只装 Android 命令行工具 + JDK，跳过 Android Studio，体积能省下很大一块。代价是要手动配 `sdkmanager` 并自己接受 license，且 Capacitor 官方文档默认引导装 Android Studio。该做法需自行验证，不作为默认路径。

---


## 10. 假设与需人工核实项

| 项 | 状态 | 说明 |
| --- | --- | --- |
| Supabase 项目 URL 与 anon key | **需你提供** | 我不会编造凭证。未提供时先以纯本地模式开发，同步模块代码完成但不激活 |
| Supabase 邮箱 OTP 是否已在项目后台开启 | **需你在控制台确认** | 官方文档要求 Auth 提供商显式启用后才能发送邮件 |
| 各手机厂商账号的 Web 端 OAuth 能力 | **未核实** | 官方文档未逐一确认，且多数厂商 SDK 面向原生应用；v1 不实现，不在此做推断 |
| 微信开放平台个人主体能否申请网站应用登录 | **需人工核实** | 官方文档只要求「已审核通过的网站应用」，社区答复称不支持个人主体，以后台实际申请页面为准 |
| 你的华为手机系统版本 | **需你自行确认** | 以手机「设置 - 关于手机」为准。系统本身只支持 HAP，不原生支持 APK；装 APK 依赖卓易通容器 |
| 荣耀畅玩20 的系统版本 | **已查证为 Android 10 + Magic UI 4.0** | 来源为荣耀官网与 ZOL 参数页；实际系统版本以手机设置为准（可能已推送更新） |
| 荣耀畅玩20 的 WebView 版本与低配性能 | **需实测** | Android 10 出厂 WebView 可能偏旧，须先更新；Tesseract.js OCR 在该机可能明显变慢，超时则在该机降级为只读文本导入 |
| Android `SharedPreferences` 跨进程读取 | **需在 Magic UI 上实测** | 定制系统可能有额外限制；不通过则改用 ContentProvider 或随包只读副本 |
| 卓易通容器内的实际表现 | **需真机实测** | 通知投递、后台计时、本地存储是否稳定，只能在你手机上跑过才知道；不稳定则退回 PWA 形态 |
| ArkWeb 内 IndexedDB 是否可靠 | **需实测（阶段 13 第一件事）** | 若不通过，则改为 H5 只做 UI、数据经 Bridge 落 `relationalStore`，属方案级变更 |
| Tesseract.js 能否在 ArkWeb 内运行 | **需实测** | 官方未确认 WASM 在该内核的兼容性；不可用则改走 Core Vision Kit |
| 鸿蒙 Web 组件的存储开关默认值 | **以官方 API 文档为准** | 官方 Web 组件属性文档列出 `domStorageAccess` / `databaseAccess` / `fileAccess`，需显式开启后才能写入本地数据 |
| PWA 是否有桌面小组件能力 | **需按目标浏览器版本核实** | 浏览器侧尚无稳定可用的桌面小组件标准，故小组件只在原生侧做（鸿蒙卡片；安卓微件仅当走 APK 路线） |
| ArkWeb 与卡片进程是否共享 `preferences` | **需实测** | 官方文档说明 `FormExtensionAbility` 进程不常驻，但未确认与 Web 内容的存储共享范围；不通过则卡片降级为只显示倒数日 |
| Capacitor 版本与 JDK 匹配 | **需安装时确认** | 官方环境文档说明 Android Studio 会自动装合适的 JDK，因此不手选 JDK 版本；具体最低版本要求以安装当次 Capacitor 官方文档为准 |
| Tesseract.js 中文识别精度 | **需实测** | 中文是 OCR 弱项，识别结果一律经过校对界面，不做静默写入。首次加载 `chi_sim` 语言包体积较大，需实测首屏体验 |
| 教务系统文本格式 | **未知** | 各校排版差异大。解析器按通用规则实现，需你用真实复制文本回归验证，我再按样本补规则 |
| 节次时间映射（第 X 节几点） | **假设** | 默认第 1 节 08:00、每节 45 分钟、课间 5 分钟，设置页可改 |
| 学期周数 | **假设** | 默认 20 周，设置页可改 |
| iOS 上 PWA 的 Web 通知限制 | **需实测** | 结论以实际设备测试为准，因此提醒同时提供页面内音频作为兜底 |

---

## 11. 验证步骤

每阶段结束执行：

1. `npm run build` —— TypeScript 编译与打包零错误。
2. `npm run dev` —— 逐条走查该阶段功能（用浏览器子代理截图验证关键页面：今日、课表、专注、日记、总结）。
3. 移动端断点检查（375px / 768px / 1440px 三档 + 浅色/深色），按 §3.8 视觉验收标准逐页比对截图。
4. 数据持久化验证：刷新页面、关闭后重开，数据仍在（IndexedDB）。
5. 导入流程验证：粘贴一段模拟课表文本 → 校对 → 生成 → 周视图出现对应课程。
6. 最终验收：
   - 新课表可手动录入并在周视图正确按周显示；
   - 三种待办均能在今日页正确聚合；
   - 番茄钟计时准确（切后台再切回不漂移）、结束后记录入库；
   - 日记可写可改可查；周/月总结自动统计数字正确；
   - 断网状态下全部功能可用；配置 Supabase 后两台设备数据能同步一致；
   - 浏览器安装为 PWA 后可离线打开；
   - **登录验证**：邮箱验证码能收到并登录，登出后本地数据不丢，重新登录后数据仍在；
   - **手机真机验证（两台都要过）**：按 §9.1 分别在华为机与荣耀机完成「新建一门课 → 加待办 → 跑一次番茄钟 → 写一篇日记」全流程；
   - **APK 验证（荣耀机，阶段 14）**：`app-debug.apk` 能原生安装并启动；番茄钟结束能收到通知；杀掉进程重开数据仍在；截图 OCR 在该机的耗时记录在案（超时则确认降级逻辑生效）；
   - **鸿蒙 HAP 验证（华为机，阶段 13）**：DevEco 出包并装到手机；数据读写正常（杀进程重开仍在）；番茄钟结束收到系统通知；`resource://rawfile/` 下路由与返回键正常；熄屏 5 分钟后回来计时与统计仍正确；
   - **小组件验证（阶段 15）**：两端卡片分别添加后数据正确；勾选一条待办后卡片能刷新；跨零点后日期正确更新；
   - **学段验证**：分别以「大学 / 初中」两种学段跑一遍课表页与新建课程表单，确认周次 UI、学分/教材字段、待办用词按 §4.1 差异表正确切换，且切换学段不破坏已有数据；
   - **作业提醒验证**：给一条作业设 1 分钟后的 `dueAt`，到点能收到提醒且不重复弹。

---

## 12. 参考来源（官方文档）

计划中涉及平台限制的结论均来自以下官方文档，可在执行前复核：

- Supabase 手机号登录需配置第三方短信服务商：[Phone Auth with Twilio](https://supabase.com/docs/guides/auth/phone-login/twilio)、[Configure Phone Sign-in & MFA](https://supabase.com/docs/guides/self-hosting/self-hosted-phone-mfa)、[Supabase CLI config（SMS provider 列表）](https://supabase.com/docs/guides/local-development/cli/config)
- 微信小程序内嵌网页需配置业务域名，且不对个人类型账号开放：[业务域名 - 微信开放文档](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/domain.html)
- 微信网页授权仅支持已认证服务号：[微信网页应用授权登录](https://developers.weixin.qq.com/doc/oplatform/developers/dev/auth/h5.html)
- 微信网站应用登录需已审核通过的网站应用：[网站应用授权登录](https://developers.weixin.qq.com/doc/oplatform/developers/dev/auth/web.html)
- HarmonyOS NEXT 移除 AOSP 兼容层、系统仅支持鸿蒙原生应用：[鸿蒙手机适配与对接技术详解（华为开发者联盟）](https://developer.huawei.com/consumer/cn/blog/topic/03215559445057105)、[华为开发者问答：NEXT 机型仅支持鸿蒙原生应用](https://developer.huawei.com/consumer/cn/forum/topic/0204229298603106010)
- Capacitor 安卓环境要求（Android Studio 会自动安装所需 JDK）：[Environment Setup - Capacitor Docs](https://capacitorjs.jp/docs/getting-started/environment-setup)
- 鸿蒙 Web 组件加载本地 rawfile 页面：[使用Web组件加载页面 - HarmonyOS 开发者文档](https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/web-page-loading-with-web-components)
- 鸿蒙 Web 组件属性（`domStorageAccess` / `databaseAccess` / `fileAccess` 等）与 `resource://rawfile/` 前缀说明：[Web - ArkTS 组件](https://developer.huawei.com/consumer/cn/doc/harmonyos-references/ts-basic-components-web-V5)、[WebviewController](https://developer.huawei.com/consumer/cn/doc/harmonyos-references/arkts-apis-webview-webviewcontroller/)
- 鸿蒙通用文字识别 OCR：[Core Vision Kit 简介](https://device.harmonyos.com/cn/docs/apiref/harmonyos-guides/core-vision-introduction)、[通用文字识别](https://device.harmonyos.com/cn/docs/apiref/harmonyos-guides/core-vision-text-recognition)、[识别准确度优化建议（官方 FAQ）](https://developer.huawei.com/consumer/cn/doc/harmonyos-faqs/faqs-core-vision-3)
- 鸿蒙服务卡片（桌面小组件）：[创建 ArkTS 卡片](https://developer.huawei.com/consumer/cn/doc/HarmonyOS-Guides/arkts-ui-widget-creation)、[配置 ArkTS 卡片的配置文件](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/arkts-ui-widget-configuration)、[管理 ArkTS 卡片生命周期（进程不常驻、约 10 秒后退出）](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/arkts-ui-widget-lifecycle)
- Android 应用微件（荣耀机）：[应用 widget 概览](https://developer.android.google.cn/develop/ui/views/appwidgets/overview)、[Create a basic widget](https://developer.android.google.cn/develop/ui/views/appwidgets)、[Create an app widget with Glance](https://developer.android.google.cn/develop/ui/compose/glance/create-app-widget)
- 荣耀畅玩20 为 Android 10 + Magic UI 4.0：[荣耀官网产品页](https://www.hihonor.com/cn/phones/honor-changwan20/)、[ZOL 参数页](https://detail.zol.com.cn/1369/1368382/param.shtml)
- 微信开放平台个人主体资质问题（社区答复，非官方政策页，需以后台为准）：[微信开放社区讨论](https://developers.weixin.qq.com/community/develop/doc/00040a139982c0478f157079466800)

> 标注为「需人工核实」的条目，我未能找到可直接引用的官方政策页面，因此不作推断，按上述状态保留。
