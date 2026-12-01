import { useMemo } from 'react'
import { Check, Plus } from 'lucide-react'
import { db } from '@/db/schema'
import type { Course, CourseSession, Todo } from '@/db/schema'
import { usePeriods } from '@/lib/periods'
import type { Period } from '@/lib/periods'
import { CourseCard } from '@/components/course/CourseCard'

/** 单节高度（px） */
const PERIOD_H = 44
/** 段间空档高度（px） */
const GAP_H = 22
/** 时间轴上待办条的高度 */
const TODO_H = 28
/** 相邻待办条的最小垂直间距 */
const TODO_GAP = 2
/** 间隔超过这个分钟数才插入空档 */
const GAP_THRESHOLD = 30

interface TimelineLayout {
  tops: Map<number, number>
  gaps: { top: number; height: number; label: string }[]
  total: number
}

/** HH:mm → 当天分钟数 */
function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** 空档标签：按下一节的开始时刻判断 */
function gapLabel(nextStart: string): string {
  const minutes = toMinutes(nextStart)
  if (minutes < 12 * 60) return '课间'
  if (minutes < 16 * 60) return '午休'
  return '晚餐'
}

/** 根据节次配置计算每节的像素位置与空档 */
function buildLayout(periods: Period[]): TimelineLayout {
  const tops = new Map<number, number>()
  const gaps: TimelineLayout['gaps'] = []
  let cursor = 0

  periods.forEach((p, index) => {
    tops.set(p.period, cursor)
    cursor += PERIOD_H

    const next = periods[index + 1]
    if (!next) return
    const idle = toMinutes(next.start) - toMinutes(p.end)
    if (idle >= GAP_THRESHOLD) {
      gaps.push({ top: cursor, height: GAP_H, label: gapLabel(next.start) })
      cursor += GAP_H
    }
  })

  return { tops, gaps, total: cursor }
}

/** HH:mm → 时间轴像素位置，落在节次内按比例插值，落在空档里按空档比例插值 */
function timeToTop(hhmm: string, periods: Period[], layout: TimelineLayout): number {
  if (periods.length === 0) return 0

  const target = toMinutes(hhmm)
  const first = periods[0]
  const last = periods[periods.length - 1]
  if (target <= toMinutes(first.start)) return 0
  if (target >= toMinutes(last.end)) return Math.max(0, layout.total - TODO_H)

  for (const p of periods) {
    const start = toMinutes(p.start)
    const end = toMinutes(p.end)
    if (target >= start && target < end) {
      const ratio = (target - start) / (end - start)
      return (layout.tops.get(p.period) ?? 0) + ratio * (PERIOD_H - 2)
    }
  }

  for (let i = 0; i < periods.length - 1; i++) {
    const end = toMinutes(periods[i].end)
    const nextStart = toMinutes(periods[i + 1].start)
    if (target >= end && target < nextStart) {
      const prevBottom = (layout.tops.get(periods[i].period) ?? 0) + PERIOD_H - 2
      const nextTop = layout.tops.get(periods[i + 1].period) ?? prevBottom
      const ratio = (target - end) / (nextStart - end)
      return prevBottom + ratio * (nextTop - prevBottom)
    }
  }

  return 0
}

interface DayTimelineProps {
  sessions: (CourseSession & { course?: Course })[]
  /** 已设具体时刻的待办，落位到时间轴 */
  timedTodos: Todo[]
  /** 点击空档的新增按钮 */
  onAddTodo: () => void
  onEditTodo: (todo: Todo) => void
}

/**
 * 单日时间轴：按节次排布课程，已设时刻的待办落在对应位置，空档可新建待办
 */
export function DayTimeline({ sessions, timedTodos, onAddTodo, onEditTodo }: DayTimelineProps) {
  const periods = usePeriods()
  const layout = useMemo(() => buildLayout(periods), [periods])

  // 按时刻排序后依次落位，重叠时向下顺延避免叠在一起
  const placedTodos = useMemo(() => {
    const sorted = timedTodos
      .filter((t) => t.dueAt)
      .sort((a, b) => a.dueAt!.localeCompare(b.dueAt!))

    let lastBottom = -Infinity
    return sorted.map((todo) => {
      const natural = timeToTop(todo.dueAt!, periods, layout)
      const stacked = Math.max(natural, lastBottom + TODO_GAP)
      lastBottom = stacked + TODO_H
      return { todo, top: Math.min(stacked, Math.max(0, layout.total - TODO_H)) }
    })
  }, [timedTodos, periods, layout])

  async function toggleTodo(todo: Todo) {
    const now = new Date().toISOString()
    await db.todos.update(todo.id!, {
      done: !todo.done,
      doneAt: todo.done ? undefined : now,
      updatedAt: now,
    })
  }

  return (
    <div className="flex gap-1.5">
      {/* 时间刻度列 */}
      <div className="relative w-11 shrink-0" style={{ height: layout.total }} aria-hidden="true">
        {periods.map((p) => (
          <div
            key={p.period}
            className="absolute right-1 text-right leading-none"
            style={{ top: layout.tops.get(p.period) }}
          >
            <div className="text-[11px] text-[var(--text-faint)] tabular-nums">{p.start}</div>
            <div className="text-[10px] text-[var(--text-faint)] tabular-nums mt-1">{p.period}</div>
          </div>
        ))}
      </div>

      {/* 时间轴主体 */}
      <div className="relative flex-1 min-w-0" style={{ height: layout.total }}>
        {/* 节次空档：点击即新建当天待办 */}
        {periods.map((p) => (
          <button
            key={p.period}
            type="button"
            onClick={onAddTodo}
            aria-label={`第 ${p.period} 节 ${p.start}-${p.end}，添加待办`}
            className="group absolute left-0 right-0 rounded-block border border-dashed border-transparent hover:border-[var(--accent)] hover:bg-[var(--accent-soft)] transition-colors flex items-center justify-center"
            style={{ top: layout.tops.get(p.period), height: PERIOD_H - 2 }}
          >
            <span className="opacity-0 group-hover:opacity-100 text-[var(--accent)] text-[12px] font-medium flex items-center gap-1 transition-opacity">
              <Plus size={13} aria-hidden="true" />
              加待办
            </span>
          </button>
        ))}

        {/* 午休 / 晚餐等长空档 */}
        {layout.gaps.map((gap) => (
          <div
            key={gap.top}
            className="absolute left-0 right-0 flex items-center gap-2 pointer-events-none"
            style={{ top: gap.top, height: gap.height }}
            aria-hidden="true"
          >
            <div className="flex-1 border-t border-dashed border-[var(--border)]" />
            <span className="text-[10px] text-[var(--text-faint)]">{gap.label}</span>
            <div className="flex-1 border-t border-dashed border-[var(--border)]" />
          </div>
        ))}

        {/* 课程块 */}
        {sessions.map((s) => {
          if (!s.course) return null
          const top = layout.tops.get(s.startPeriod)
          const endTop = layout.tops.get(s.endPeriod)
          if (top === undefined || endTop === undefined) return null
          const height = endTop + PERIOD_H - 2 - top
          return (
            <div key={s.id} className="absolute left-0 right-0 z-10" style={{ top, height }}>
              <CourseCard session={s} course={s.course} />
            </div>
          )
        })}

        {/* 待办条：靠右叠放，避免遮挡课程名 */}
        {placedTodos.map(({ todo, top }) => (
          <div key={todo.id} className="absolute right-0 z-20 w-[62%]" style={{ top, height: TODO_H }}>
            <div
              className={[
                'h-full flex items-center gap-1.5 pl-1.5 pr-1 rounded-block border shadow-[0_1px_3px_rgba(0,0,0,0.08)]',
                todo.done
                  ? 'bg-[var(--surface-2)] border-[var(--border)]'
                  : 'bg-surface border-[var(--accent)]',
              ].join(' ')}
            >
              <button
                type="button"
                role="checkbox"
                aria-checked={todo.done}
                aria-label={`${todo.title}（${todo.done ? '已完成' : '未完成'}）`}
                onClick={() => toggleTodo(todo)}
                className={[
                  'shrink-0 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-colors',
                  todo.done
                    ? 'bg-[var(--accent)] border-[var(--accent)]'
                    : 'border-[var(--border)] hover:border-[var(--accent)]',
                ].join(' ')}
              >
                {todo.done && <Check size={10} strokeWidth={3} className="text-[var(--surface)]" aria-hidden="true" />}
              </button>
              <button
                type="button"
                onClick={() => onEditTodo(todo)}
                className="flex-1 min-w-0 flex items-center gap-1.5 text-left"
                aria-label={`编辑待办：${todo.title}`}
              >
                <span className="text-[11px] tabular-nums font-medium text-[var(--accent)] shrink-0">
                  {todo.dueAt}
                </span>
                <span
                  className={[
                    'text-[11px] truncate',
                    todo.done ? 'line-through text-[var(--text-faint)]' : 'text-[var(--text)]',
                  ].join(' ')}
                >
                  {todo.title}
                </span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
