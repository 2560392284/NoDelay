import { useState } from 'react'
import { Check, Pencil, Plus } from 'lucide-react'
import { db, type Goal, type GoalCheckin } from '@/db/schema'
import { useGoalCheckins, useGoals } from '@/db/repositories/queries'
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
import { Button } from '@/components/ui/Button'
import { GoalEditor } from '@/components/goal/GoalEditor'

export default function Goals() {
  const today = todayStr()
  const goals = useGoals()
  const checkins = useGoalCheckins()
  const [period, setPeriod] = useState<GoalPeriod>('day')
  const [editor, setEditor] = useState<{ goal?: Goal } | null>(null)

  const list = (goals ?? []).filter((goal) => goal.period === period)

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

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">目标</h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-0.5">定一个周期目标，打卡看连续</p>
        </div>
        <Button onClick={() => setEditor({})} className="flex-shrink-0">
          <Plus size={16} className="mr-1" aria-hidden="true" />
          新建
        </Button>
      </div>

      <div className="flex p-0.5 rounded-btn bg-[var(--surface-2)] w-fit" role="group" aria-label="目标周期筛选">
        {GOAL_PERIODS.map((item) => (
          <button
            key={item.v}
            type="button"
            onClick={() => setPeriod(item.v)}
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
              checkins={checkins ?? []}
              today={today}
              onCheckIn={() => handleCheckIn(goal)}
              onUndo={() => handleUndo(goal)}
              onEdit={() => setEditor({ goal })}
            />
          ))}
        </div>
      )}

      <GoalEditor
        open={editor !== null}
        onClose={() => setEditor(null)}
        goal={editor?.goal}
        defaultPeriod={period}
        onSaved={setPeriod}
      />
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
