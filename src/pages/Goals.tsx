import { useEffect, useState } from 'react'
import { Check, Pencil, Plus } from 'lucide-react'
import { db, type Goal, type GoalCheckin, type KeyResult, type Objective, type Semester } from '@/db/schema'
import {
  useGoalCheckins,
  useGoals,
  useKeyResults,
  useObjectives,
  useSemester,
} from '@/db/repositories/queries'
import { todayStr } from '@/lib/date'
import {
  GOAL_PERIODS,
  countInPeriod,
  periodKey,
  periodUnit,
  streakOf,
  targetOf,
  type GoalPeriod,
} from '@/lib/goals'
import {
  daysLeft,
  formatShortRange,
  krProgress,
  objectiveProgress,
  objectiveStatus,
  quarterRange,
} from '@/lib/okr'
import { Button } from '@/components/ui/Button'
import { GoalEditor } from '@/components/goal/GoalEditor'
import { ObjectiveEditor } from '@/components/goal/ObjectiveEditor'
import { useAppStore } from '@/stores/useAppStore'

type Tab = 'okr' | 'habit'

export default function Goals() {
  const today = todayStr()
  const goals = useGoals()
  const checkins = useGoalCheckins()
  const objectives = useObjectives()
  const keyResults = useKeyResults()
  const semester = useSemester()
  const goalMode = useAppStore((s) => s.goalMode)

  const [tab, setTab] = useState<Tab>(goalMode === 'habit' ? 'habit' : 'okr')
  const [period, setPeriod] = useState<GoalPeriod>('day')
  const [goalEditor, setGoalEditor] = useState<{ goal?: Goal } | null>(null)
  const [objectiveEditor, setObjectiveEditor] = useState<{ objective?: Objective } | null>(null)

  // 设置里选了单模式时，直接按该模式展示，忽略页内 Tab
  const activeTab: Tab = goalMode === 'both' ? tab : goalMode === 'okr' ? 'okr' : 'habit'
  const subtitle = goalMode === 'both'
    ? '用 OKR 拆解长期目标，也能保留习惯打卡'
    : goalMode === 'okr'
      ? '定一个目标，再拆成 2-3 个可量化的关键结果'
      : '定一个周期目标，打卡看连续'

  const objectiveList = objectives ?? []
  const krList = keyResults ?? []

  async function handleCheckIn(goal: Goal) {
    if (!goal.id) return
    await db.goalCheckins.add({
      goalId: goal.id,
      date: today,
      createdAt: new Date().toISOString(),
    })
  }

  // 撤销本周期内最近一次打卡，计数型目标也能逐次回退
  async function handleUndo(goal: Goal) {
    if (!goal.id) return
    const key = periodKey(today, goal.period)
    const latest = (checkins ?? [])
      .filter((c) => c.goalId === goal.id && periodKey(c.date, goal.period) === key)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
    if (latest?.id) await db.goalCheckins.delete(latest.id)
  }

  async function handleKrCommit(kr: KeyResult, next: number) {
    if (!kr.id) return
    if (next === kr.currentValue) return
    await db.keyResults.update(kr.id, {
      currentValue: next,
      updatedAt: new Date().toISOString(),
    })
  }

  const objectiveKrs = (objectiveId: number | undefined) =>
    objectiveId ? krList.filter((kr) => kr.objectiveId === objectiveId) : []

  const editorKrs = objectiveEditor?.objective?.id
    ? objectiveKrs(objectiveEditor.objective.id)
    : []

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">目标</h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-0.5">{subtitle}</p>
        </div>
        <Button
          onClick={() => (activeTab === 'okr' ? setObjectiveEditor({}) : setGoalEditor({}))}
          className="flex-shrink-0"
        >
          <Plus size={16} className="mr-1" aria-hidden="true" />
          新建
        </Button>
      </div>

      {goalMode === 'both' && (
        <div className="flex p-0.5 rounded-btn bg-[var(--surface-2)] w-fit" role="group" aria-label="目标类型">
          {([
            { v: 'okr' as Tab, label: 'OKR' },
            { v: 'habit' as Tab, label: '习惯打卡' },
          ]).map((item) => (
            <button
              key={item.v}
              type="button"
              onClick={() => setTab(item.v)}
              aria-pressed={activeTab === item.v}
              className={[
                'h-8 px-4 rounded-[10px] text-[13px] font-medium transition-colors',
                activeTab === item.v
                  ? 'bg-surface text-[var(--text)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]',
              ].join(' ')}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {activeTab === 'okr' ? (
        <OkrSection
          objectives={objectiveList}
          semester={semester}
          today={today}
          krsOf={objectiveKrs}
          onEdit={(objective) => setObjectiveEditor({ objective })}
          onKrCommit={handleKrCommit}
        />
      ) : (
        <HabitSection
          goals={goals ?? []}
          checkins={checkins ?? []}
          today={today}
          period={period}
          onPeriodChange={setPeriod}
          onCheckIn={handleCheckIn}
          onUndo={handleUndo}
          onEdit={(goal) => setGoalEditor({ goal })}
        />
      )}

      <GoalEditor
        open={goalEditor !== null}
        onClose={() => setGoalEditor(null)}
        goal={goalEditor?.goal}
        defaultPeriod={period}
        onSaved={setPeriod}
      />

      <ObjectiveEditor
        open={objectiveEditor !== null}
        onClose={() => setObjectiveEditor(null)}
        objective={objectiveEditor?.objective}
        krs={editorKrs}
        semester={semester}
      />
    </div>
  )
}

// ========== OKR ==========

interface OkrSectionProps {
  objectives: Objective[]
  semester: Semester | undefined
  today: string
  krsOf: (objectiveId: number | undefined) => KeyResult[]
  onEdit: (objective: Objective) => void
  onKrCommit: (kr: KeyResult, next: number) => void
}

function OkrSection({ objectives, semester, today, krsOf, onEdit, onKrCommit }: OkrSectionProps) {
  if (objectives.length === 0) {
    return (
      <div className="rounded-card bg-surface-2 p-8 text-center">
        <p className="text-[14px] text-[var(--text-muted)]">
          还没有目标。先写一个 O，再拆 2-3 个可量化的 KR
        </p>
        <p className="text-[12px] text-[var(--text-faint)] mt-1.5">
          例如：O「数据结构能写项目」→ KR「刷完 300 道题」「手写完成 2 个小项目」
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {objectives.map((objective) => (
        <ObjectiveCard
          key={objective.id}
          objective={objective}
          krs={krsOf(objective.id)}
          semester={semester}
          today={today}
          onEdit={() => onEdit(objective)}
          onKrCommit={onKrCommit}
        />
      ))}
    </div>
  )
}

function ObjectiveCard({
  objective,
  krs,
  semester,
  today,
  onEdit,
  onKrCommit,
}: {
  objective: Objective
  krs: KeyResult[]
  semester: Semester | undefined
  today: string
  onEdit: () => void
  onKrCommit: (kr: KeyResult, next: number) => void
}) {
  const progress = objectiveProgress(krs)
  const percent = Math.round(progress * 100)
  const status = objectiveStatus(objective, krs, today)
  const dimmed = status !== 'active'

  const badge = objective.periodType === 'semester'
    ? (semester?.name ?? '本学期')
    : objective.periodType === 'quarter'
      ? quarterRange(objective.startDate).label
      : formatShortRange(objective.startDate, objective.endDate)

  const left = daysLeft(objective.endDate, today)
  const leftLabel = status === 'done'
    ? '已达成'
    : status === 'expired'
      ? `已结束 · ${formatShortRange(objective.startDate, objective.endDate)}`
      : left === 0
        ? '今天截止'
        : `还有 ${left} 天`

  return (
    <div className="rounded-card bg-surface border border-[var(--border)] p-4">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className={[
              'text-[15px] font-semibold break-words',
              dimmed ? 'text-[var(--text-muted)]' : 'text-[var(--text)]',
            ].join(' ')}>
              {objective.title}
            </h2>
            <span className="text-[11px] px-1.5 py-0.5 rounded-tag bg-[var(--surface-2)] text-[var(--text-muted)]">
              {badge}
            </span>
          </div>
          {objective.description && (
            <p className="text-[12px] text-[var(--text-faint)] mt-1 break-words leading-relaxed">
              {objective.description}
            </p>
          )}
          <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">{leftLabel}</div>
        </div>

        <button
          type="button"
          onClick={onEdit}
          aria-label={`编辑目标：${objective.title}`}
          className="w-9 h-9 flex-shrink-0 rounded-btn flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
        >
          <Pencil size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <div
          className="flex-1 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${objective.title} 总进度 ${percent}%`}
        >
          <div
            className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className="w-9 shrink-0 text-right text-[12px] font-semibold tabular-nums text-[var(--text-muted)]">
          {percent}%
        </span>
      </div>

      {krs.length > 0 && (
        <div className="mt-3 pt-3 border-t border-[var(--border)] space-y-2.5">
          {krs.map((kr) => (
            <KrRow key={kr.id} kr={kr} onCommit={(next) => onKrCommit(kr, next)} />
          ))}
        </div>
      )}
    </div>
  )
}

function KrRow({ kr, onCommit }: { kr: KeyResult; onCommit: (next: number) => void }) {
  const [draft, setDraft] = useState(String(kr.currentValue))
  const percent = Math.round(krProgress(kr) * 100)
  const lo = Math.min(kr.startValue, kr.targetValue)
  const hi = Math.max(kr.startValue, kr.targetValue)
  const step = kr.targetValue >= kr.startValue ? 1 : -1

  // 外部（按钮 / 其他端）改了当前值时同步输入框
  useEffect(() => {
    setDraft(String(kr.currentValue))
  }, [kr.currentValue])

  function commit(raw: string) {
    const parsed = Number(raw)
    if (!Number.isFinite(parsed)) {
      setDraft(String(kr.currentValue))
      return
    }
    const next = Math.min(hi, Math.max(lo, parsed))
    setDraft(String(next))
    onCommit(next)
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="w-1.5 h-1.5 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden="true" />
        <span className="flex-1 min-w-0 text-[13px] text-[var(--text)] truncate">{kr.title}</span>

        <input
          type="number"
          inputMode="decimal"
          aria-label={`${kr.title} 当前值`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={(e) => commit(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') commit((e.target as HTMLInputElement).value) }}
          className="w-[58px] h-7 px-1.5 rounded-btn bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[12px] text-right tabular-nums"
        />
        <span className="shrink-0 text-[11px] text-[var(--text-faint)] tabular-nums whitespace-nowrap">
          / {kr.targetValue}{kr.unit ? ` ${kr.unit}` : ''}
        </span>
        <button
          type="button"
          onClick={() => onCommit(Math.min(hi, Math.max(lo, kr.currentValue + step)))}
          aria-label={`${kr.title} 进展 +1`}
          className="w-7 h-7 shrink-0 rounded-btn flex items-center justify-center bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-80 transition-opacity"
        >
          <Plus size={13} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-1.5 ml-3.5 h-1 rounded-full bg-[var(--surface-2)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[var(--accent)] opacity-60 transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

// ========== 习惯打卡 ==========

interface HabitSectionProps {
  goals: Goal[]
  checkins: GoalCheckin[]
  today: string
  period: GoalPeriod
  onPeriodChange: (period: GoalPeriod) => void
  onCheckIn: (goal: Goal) => void
  onUndo: (goal: Goal) => void
  onEdit: (goal: Goal) => void
}

function HabitSection({
  goals,
  checkins,
  today,
  period,
  onPeriodChange,
  onCheckIn,
  onUndo,
  onEdit,
}: HabitSectionProps) {
  const list = goals.filter((goal) => goal.period === period)

  return (
    <div className="space-y-4">
      <div className="flex p-0.5 rounded-btn bg-[var(--surface-2)] w-fit" role="group" aria-label="目标周期筛选">
        {GOAL_PERIODS.map((item) => (
          <button
            key={item.v}
            type="button"
            onClick={() => onPeriodChange(item.v)}
            aria-pressed={period === item.v}
            className={[
              'h-8 px-4 rounded-[10px] text-[13px] font-medium transition-colors',
              period === item.v
                ? 'bg-surface text-[var(--text)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]',
            ].join(' ')}
          >
            {item.label}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-card bg-surface-2 p-8 text-center">
          <p className="text-[14px] text-[var(--text-muted)]">
            还没有{GOAL_PERIODS.find((p) => p.v === period)?.label}目标，点右上角新建一个
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              checkins={checkins}
              today={today}
              onCheckIn={() => onCheckIn(goal)}
              onUndo={() => onUndo(goal)}
              onEdit={() => onEdit(goal)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function GoalCard({
  goal,
  checkins,
  today,
  onCheckIn,
  onUndo,
  onEdit,
}: {
  goal: Goal
  checkins: GoalCheckin[]
  today: string
  onCheckIn: () => void
  onUndo: () => void
  onEdit: () => void
}) {
  const target = targetOf(goal)
  const count = goal.id ? countInPeriod(checkins, goal.id, today, goal.period) : 0
  const done = count >= target
  const streak = streakOf(goal, checkins, today)
  const percent = Math.min(100, Math.round((count / target) * 100))
  const unit = periodUnit(goal.period)

  return (
    <div className="rounded-card bg-surface border border-[var(--border)] p-4">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <div className={[
            'text-[15px] font-semibold break-words',
            done ? 'text-[var(--text-muted)]' : 'text-[var(--text)]',
          ].join(' ')}>
            {goal.title}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] mt-1 tabular-nums">
            本期 {count}/{target}
            {streak > 0 && ` · 连续 ${streak} ${unit}`}
          </div>
        </div>

        <button
          type="button"
          onClick={onEdit}
          aria-label={`编辑目标：${goal.title}`}
          className="w-9 h-9 flex-shrink-0 rounded-btn flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
        >
          <Pencil size={14} aria-hidden="true" />
        </button>

        {done ? (
          <button
            type="button"
            onClick={onUndo}
            className="h-9 flex-shrink-0 px-3 rounded-btn bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-medium flex items-center gap-1 hover:opacity-80 transition-opacity"
          >
            <Check size={15} aria-hidden="true" />
            已完成
          </button>
        ) : (
          <button
            type="button"
            onClick={onCheckIn}
            className="h-9 flex-shrink-0 px-3 rounded-btn bg-[var(--accent)] text-[var(--surface)] text-[13px] font-medium flex items-center gap-1 hover:opacity-90 transition-opacity"
          >
            <Plus size={15} aria-hidden="true" />
            {target > 1 ? '打卡 +1' : '打卡'}
          </button>
        )}
      </div>

      <div
        className="mt-3 h-1.5 rounded-full bg-[var(--surface-2)] overflow-hidden"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${goal.title} 本期进度 ${count}/${target}`}
      >
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
