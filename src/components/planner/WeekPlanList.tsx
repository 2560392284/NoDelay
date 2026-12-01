import type { Course, CourseSession, Todo } from '@/db/schema'
import { formatPeriodRange } from '@/lib/periods'
import { COURSE_COLORS } from '@/lib/colors'
import { parseDate, todayStr, weekdayName } from '@/lib/date'
import { TodoItem } from '@/components/todo/TodoItem'

interface WeekPlanListProps {
  /** 周一 → 周日 7 个日期 */
  weekDates: string[]
  sessions: (CourseSession & { course?: Course })[]
  todosByDate: Map<string, Todo[]>
  onEditTodo: (todo: Todo) => void
  /** 桌面端两列，移动端单列 */
  columns: 1 | 2
}

/**
 * 周计划：7 天卡片，逐日汇总课程与到期待办
 */
export function WeekPlanList({ weekDates, sessions, todosByDate, onEditTodo, columns }: WeekPlanListProps) {
  const today = todayStr()

  const sessionsByDay = new Map<number, (CourseSession & { course?: Course })[]>()
  for (const s of sessions) {
    const list = sessionsByDay.get(s.dayOfWeek) ?? []
    list.push(s)
    sessionsByDay.set(s.dayOfWeek, list)
  }
  for (const list of sessionsByDay.values()) {
    list.sort((a, b) => a.startPeriod - b.startPeriod)
  }

  return (
    <div className={columns === 2 ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
      {weekDates.map((dateStr, idx) => {
        const daySessions = sessionsByDay.get(idx + 1) ?? []
        const dayTodos = todosByDate.get(dateStr) ?? []
        const isToday = dateStr === today
        const empty = daySessions.length === 0 && dayTodos.length === 0
        const date = parseDate(dateStr)

        return (
          <section
            key={dateStr}
            className={[
              'rounded-card border bg-surface p-3',
              isToday ? 'border-[var(--accent)]' : 'border-[var(--border)]',
            ].join(' ')}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-baseline gap-1.5">
                <span className={['text-[14px] font-semibold', isToday ? 'text-[var(--accent)]' : 'text-[var(--text)]'].join(' ')}>
                  {weekdayName(dateStr)}
                </span>
                <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
                  {date.getMonth() + 1}/{date.getDate()}
                </span>
              </div>
              {isToday && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-tag bg-[var(--accent-soft)] text-[var(--accent)]">
                  今天
                </span>
              )}
            </div>

            {empty ? (
              <div className="text-[12px] text-[var(--text-faint)] py-1">无安排</div>
            ) : (
              <div className="space-y-1.5">
                {daySessions.map((s) => {
                  if (!s.course) return null
                  const color = COURSE_COLORS[s.course.color] ?? COURSE_COLORS.moss
                  return (
                    <div key={s.id} className="flex items-center gap-2 text-[12px]">
                      <span className="w-1 h-3.5 rounded-full shrink-0" style={{ backgroundColor: color }} aria-hidden="true" />
                      <span className="tabular-nums text-[var(--text-faint)] shrink-0">
                        {formatPeriodRange(s.startPeriod, s.endPeriod)}
                      </span>
                      <span className="truncate font-medium" style={{ color }}>{s.course.name}</span>
                      {s.location && (
                        <span className="truncate text-[var(--text-faint)]">{s.location}</span>
                      )}
                    </div>
                  )
                })}

                {dayTodos.length > 0 && (
                  <div className={daySessions.length > 0 ? 'pt-1.5 border-t border-[var(--border)]' : ''}>
                    {dayTodos.map((t) => (
                      <TodoItem key={t.id} todo={t} compact onEdit={() => onEditTodo(t)} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
