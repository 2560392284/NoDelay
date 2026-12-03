# 目标页 OKR 改造方案

## 一、目标概述

把现有「目标打卡」页升级为 OKR + 习惯打卡并存的结构：

- **OKR 模式**：Objective（目标）+ Key Result（关键结果）两层，每个 KR 用「起始值 / 目标值 / 当前值」表达进度，O 的进度由 KR 平均得出。
- **习惯打卡模式**：完全保留现有的每天/每周/每月打卡与连续天数，数据与逻辑不动。
- **展示方式可在设置里选择**：两者都显示（默认）/ 只显示 OKR / 只显示习惯打卡。
- **O 的周期三种都支持**：跟随当前学期、按季度、自定义起止日期，在新建/编辑目标时选择。

## 二、现状分析

| 位置 | 现状 |
| --- | --- |
| `src/pages/Goals.tsx` | 单页展示习惯打卡目标，按 `period`（day/week/month）分段筛选；`GoalCard` 为页内组件 |
| `src/components/goal/GoalEditor.tsx` | Sheet 编辑器：标题 + 周期三选 + 每周期打卡次数 Stepper；删除时连带清 `goalCheckins` |
| `src/lib/goals.ts` | 周期键、周期内计数、连续达标 `streakOf` 等纯函数 |
| `src/lib/goals.test.ts` | 上述函数的单元测试（vitest） |
| `src/db/schema.ts` | Dexie v4；`goals`、`goalCheckins` 两张表 |
| `src/db/repositories/queries.ts` | `useGoals()`、`useGoalCheckins()` |
| `src/db/backup.ts` | 备份白名单 8 张表，导出/恢复/清空/清示例全部逐表列举 |
| `src/db/backup.test.ts` | 备份导出导入、校验、清空测试 |
| `src/stores/useAppStore.ts` | 存 stage/theme/onboarded/showWeekend，均 localStorage 持久化 |
| `src/pages/Settings.tsx` | 三个 section：节次时间、备份与恢复、数据清理 |
| `src/components/layout/AppShell.tsx`、`src/pages/More.tsx` | 入口文案「目标打卡」，Target 图标 |

今日页、课表页均未引用 goals，改造范围可控。

UI 约定（沿用项目现有点法）：卡片 `rounded-card bg-surface border border-[var(--border)]`；正文 13/15px；小字 `text-[var(--text-faint)]`；主色 `var(--accent)`；桌面/移动在同一页做分支或响应式类，不新增独立端文件。

## 三、改动清单

### 1. `src/db/schema.ts` — 新增两张表（v5）

新增类型：

```ts
export type OkrPeriodType = 'semester' | 'quarter' | 'custom'

export interface Objective {
  id?: number
  title: string
  /** 一句话说明为什么要做这件事，可空 */
  description?: string
  periodType: OkrPeriodType
  /** YYYY-MM-DD，保存时写入快照 */
  startDate: string
  endDate: string
  createdAt: string
  updatedAt: string
}

export interface KeyResult {
  id?: number
  objectiveId: number
  title: string
  /** 起始值，默认 0；可大于目标值表示「减少型」KR */
  startValue: number
  targetValue: number
  /** 当前值 */
  currentValue: number
  /** 单位，如「套」「小时」「%」，可空 */
  unit?: string
  createdAt: string
  updatedAt: string
}
```

类里加 `objectives!: Table<Objective, number>`、`keyResults!: Table<KeyResult, number>`，并追加：

```ts
// v5 新增 OKR：目标与关键结果
this.version(5).stores({
  objectives: '++id, createdAt',
  keyResults: '++id, objectiveId',
})
```

旧数据与 `goals/goalCheckins` 不受影响。

### 2. `src/lib/okr.ts` — 新建纯函数模块

```ts
export const OKR_PERIOD_TYPES: { v: OkrPeriodType; label: string }[] = [
  { v: 'semester', label: '跟随学期' },
  { v: 'quarter', label: '按季度' },
  { v: 'custom', label: '自定义' },
]

clamp01(n: number): number
krProgress(kr: KeyResult): number        // (current-start)/(target-start)，双向兼容，clamp 0..1
objectiveProgress(krs: KeyResult[]): number  // 等权平均；无 KR 返回 0
semesterRange(semester: Semester | undefined): { start: string; end: string } | null
quarterRange(dateStr: string): { start: string; end: string; label: string } // 如 2026 Q4
daysLeft(endDate: string, today: string): number   // 可为负（已结束）
formatShortRange(start: string, end: string): string // 「12月1日 – 12月31日」
objectiveStatus(o, krs, today): 'done' | 'expired' | 'active'
```

规则：

- 进度 = `(current - start) / (target - start)`，`target === start` 时按 `current >= target ? 1 : 0`。
- `objectiveStatus`：进度 ≥ 1 → `done`；否则 `today > endDate` → `expired`；否则 `active`。
- `semesterRange` 用当前学期 `startDate` 与 `startDate + totalWeeks*7 - 1`（复用 `lib/date.ts` 的 `addDays`、`parseDate`、`formatDate`）。
- `quarterRange` 由月份推出 1–3/4–6/7–9/10–12 月的首末日。

### 3. `src/lib/okr.test.ts` — 新建单元测试

覆盖：`krProgress` 正常/减少型/起点=终点/超目标截断；`objectiveProgress` 平均与空数组；`quarterRange` 四个季度边界；`daysLeft` 今天/已过期；`objectiveStatus` 三态。

### 4. `src/db/repositories/queries.ts` — 新增查询

```ts
export function useObjectives()   // orderBy('createdAt')
export function useKeyResults()   // 全量，页面按 objectiveId 分组
```

### 5. `src/stores/useAppStore.ts` — 新增目标展示方式

```ts
export type GoalMode = 'both' | 'okr' | 'habit'

goalMode: GoalMode   // 默认 'both'
setGoalMode: (m: GoalMode) => void  // 写 localStorage 'nodelay.goalMode'
```

初始化写法沿用 `showWeekend`：非法值回退 `'both'`。

### 6. `src/components/goal/ObjectiveEditor.tsx` — 新建编辑器

Sheet 结构（按钮固定底部，正文可滚，参照 `TimetableSettings` 与 `GoalEditor` 的现有写法）：

1. **目标标题** input（必填，占位「如：这学期把数据结构学到能写项目」）。
2. **说明** textarea（可空，2 行，占位「为什么想做成这件事」）。
3. **周期方式** 三选按钮组（跟随学期 / 按季度 / 自定义），选中后：
   - `semester`：显示自动算出的起止日期文本，只读；无学期时提示「还没设置学期，先去课表设置」，并禁止保存。
   - `quarter`：显示当前季度起止，只读。
   - `custom`：两个 `type="date"` 输入，结束日必须晚于开始日。
   - 切换周期方式或打开弹窗时，把 `startDate/endDate` 重置为该方式的区间。
4. **关键结果** 列表：每条一张小卡
   - 标题 input（必填）+ 右侧删除按钮（至少保留 1 条）
   - 起始值 / 目标值（`type="number"`，窄输入）+ 单位 input（可空）
   - 新建 KR 时 `currentValue = startValue`
   - 底部「添加关键结果」按钮
5. 底部：取消 / 删除（编辑模式，ConfirmDialog 二次确认，连带删除该 O 的所有 KR）/ 保存。

保存逻辑：校验标题非空、每条 KR 标题非空、`targetValue !== startValue`、custom 日期合法。新增时 `db.objectives.add` 后再 `db.keyResults.bulkAdd`；编辑时 `update` O，再按 id 比对 KR：有 id 的 `update`、无 id 的 `add`、被删掉的 `delete`。保存后 `onClose()`。

### 7. `src/pages/Goals.tsx` — 页面重构

结构：

- 顶部：标题「目标」+ 副标题（随模式变化：both → 「用 OKR 拆解长期目标，也能保留习惯打卡」；okr → 「定一个目标，再拆成 2-3 个关键结果」；habit → 「定一个周期目标，打卡看连续」）+ 右上「新建」按钮（按当前模式决定打开 ObjectiveEditor 还是 GoalEditor）。
- `goalMode === 'both'` 时显示分段 Tab：`OKR` / `习惯打卡`（沿用现有 `period` 分段按钮的样式）；单模式时不显示 Tab。
- **OKR 区块**（`remaining` 为同模式下的列表）：
  - 卡片：O 标题 + 周期徽标（跟随学期 → 学期名；季度 → `2026 Q4`；自定义 → `12月1日 – 12月31日`）+ 剩余天数（`还有 42 天` / `已结束`）
  - 总进度：百分比数字 + 细进度条（复用现有 1.5px 圆角条写法）
  - KR 行：标题、`当前/目标 单位`、细进度条、`+1` 小按钮、可点击的数值输入（`type="number"`，失焦或回车提交，clamp 在 start..target 方向内）
  - 右上铅笔 → 打开 ObjectiveEditor；100% 或过期时标题与进度条转弱化色
- **习惯打卡区块**：现有内容整体保留（周期筛选、GoalCard、打卡/撤销）。
- 空态：OKR「还没有目标。先写一个 O，再拆 2-3 个可量化的 KR」；习惯保持原文案。
- 新建按钮在 OKR 模式下打开 `ObjectiveEditor`，在习惯模式下打开 `GoalEditor`（保留 `defaultPeriod`/`onSaved`）。

`GoalCard` 保持不变。

### 8. `src/pages/Settings.tsx` — 新增「目标方式」卡片

在「节次时间」与「备份与恢复」之间插入一个 section（沿用现有 `rounded-card ... p-5 mb-4` + 图标 + 标题 + 说明的写法），三选分段按钮：

- 都显示（OKR + 习惯打卡）
- 只看 OKR
- 只看习惯打卡

选择即写入 `setGoalMode`，并附一行提示「只影响目标页的展示，已有数据不会删除」。

### 9. `src/db/backup.ts` — 备份覆盖新表

- `BackupData` 加 `objectives: Objective[]`、`keyResults: KeyResult[]`。
- `requiredFields`：`objectives` 校验 id/title/periodType/startDate/endDate/createdAt/updatedAt；`keyResults` 校验 id/objectiveId/title/startValue/targetValue/currentValue/createdAt/updatedAt。
- `optionalFields`：`objectives.description`、`keyResults.unit`（均 string）。
- `validateSemantics`：`collectIds('objectives')`、`collectIds('keyResults')`，并校验 `keyResults.objectiveId` 存在于 objectives；日期格式 `/^\d{4}-\d{2}-\d{2}$/`。
- `parseBackup`：`objectives`/`keyResults` 缺失时补 `[]`（兼容旧备份）。
- `exportBackup` / `importBackup` / `clearAllData` 的 `Promise.all` 与事务表列表补上两张表。

`clearSampleData` 无需改动（OKR 不写 `isSample`）。

### 10. 入口文案

`src/components/layout/AppShell.tsx` 与 `src/pages/More.tsx`：label 由「目标打卡」改为「目标」，图标保持 `Target`。

## 四、假设与决策

1. **并存而非替换**：`goals`/`goalCheckins` 表与 `lib/goals.ts` 完全不动，新增 `objectives`/`keyResults`，避免迁移历史数据。
2. **周期快照**：O 的起止日期保存时写入库，后续学期改动不会自动改历史目标；编辑弹窗打开时按当前学期/季度重新计算，保存即刷新。
3. **进度等权**：O 的进度 = 所有 KR 进度平均，不引入权重字段，降低填写负担。
4. **KR 数值双向**：`targetValue < startValue` 视为递减型（如体重 70→65），进度公式天然支持。
5. **设置项含义**：设置里的「目标方式」只控制目标页展示（`both`/`okr`/`habit`），不删除数据、不做数据迁移。
6. **不做的事**：不加评论/对齐/O 归档字段、不加 KR 权重、不导入导出之外的同步、不改今日页展示。
7. **示例数据**：不新增示例 OKR，空态文案承担引导。

## 五、验证步骤

1. `npm run test`：`lib/okr.test.ts` 全部通过，`goals.test.ts`、`backup.test.ts` 无回归。
2. `npm run lint`：0 error（允许既有 warning 数量不变）。
3. `npm run build`：`tsc -b && vite build` 通过。
4. 浏览器实测（dev 服务器已运行于 http://localhost:5173）：
   - 设置页切到「只看 OKR」→ 目标页只剩 OKR，新建打开 ObjectiveEditor。
   - 新建 O：跟随学期 / 按季度 / 自定义三种周期分别保存成功，卡片徽标与剩余天数正确。
   - 添加 2 条 KR，`+1` 与直接输入数值后，KR 进度条、O 总进度同步变化，刷新页面后保持。
   - 删除 O 时弹出确认，确认后 KR 一并消失（IndexedDB 中无残留）。
   - 切回「都显示」，习惯打卡的打卡/撤销/连续天数行为与改造前一致。
   - 设置页导出备份 → 清空全部 → 恢复备份，OKR 数据完整回来。
