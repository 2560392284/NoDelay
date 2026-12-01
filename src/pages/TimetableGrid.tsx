import { useMemo } from 'react'
import type { Course, CourseSession } from '@/db/schema'
import { DEFAULT_PERIODS } from '@/lib/periods'
import { getWeekDates, shortWeekday, parseDate, todayStr } from '@/lib/date'
import { CourseCard } from '@/components/course/CourseCard'

interface TimetableGridProps {
  weekMonday: Date
  sessions: (CourseSession & { course?: Course })[]
  onSessionClick?: (session: CourseSession, course: Course) => void
  isDesktop?: boolean
}

export default function TimetableGrid({ weekMonday, sessions, onSessionClick, isDesktop }: TimetableGridProps) {
  const weekDates = useMemo(() => getWeekDates(weekMonday), [weekMonday])
  const today = todayStr()

  const byDay = useMemo(() => {
    const map = new Map<number, (CourseSession & { course?: Course })[]>()
    for (let i = 1; i <= 7; i++) map.set(i, [])
    for (const s of sessions) {
      map.get(s.dayOfWeek)?.push(s)
    }
    return map
  }, [sessions])

  const timeColWidth = isDesktop ? 56 : 44
  const rowHeight = isDesktop ? 48 : 48

  return (
    <div className={isDesktop ? '' : 'overflow-x-auto -mx-4 px-4'}>
      <div className={isDesktop ? '' : 'min-w-[480px]'}>
        {/* 表头 */}
        <div className="grid gap-[2px] mb-1"
          style={{ gridTemplateColumns: `${timeColWidth}px repeat(7, 1fr)` }}>
          <div />
          {weekDates.map((dateStr) => {
            const isToday = dateStr === today
            return (
              <div key={dateStr} className={[
                'text-center py-1 text-[13px] font-semibold',
                isToday ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]',
              ].join(' ')}>
                <div>{shortWeekday(dateStr)}</div>
                <div className={['text-[11px] font-normal', isToday ? 'text-[var(--accent)]' : 'text-[var(--text-faint)]'].join(' ')}>
                  {parseDate(dateStr).getDate()}
                </div>
              </div>
            )
          })}
        </div>

        {/* 主体 */}
        <div className="grid gap-[2px]"
          style={{ gridTemplateColumns: `${timeColWidth}px repeat(7, 1fr)` }}>
          {/* 时间列 */}
          <div className="flex flex-col">
            {DEFAULT_PERIODS.map((p) => (
              <div key={p.period}
                className="text-[11px] text-[var(--text-faint)] text-right pr-2 pt-0.5 tabular-nums leading-none"
                style={{ height: rowHeight }}>
                {p.start.slice(0, 5)}
              </div>
            ))}
          </div>

          {/* 每天一列 */}
          {weekDates.map((dateStr, colIdx) => {
            const isToday = dateStr === today
            const dayOfWeek = colIdx + 1
            const daySessions = byDay.get(dayOfWeek) ?? []

            return (
              <div key={dateStr} className={[
                'relative rounded-block p-[2px]',
                isToday ? 'bg-[var(--accent-soft)]' : '',
              ].join(' ')}>
                <div className="grid grid-rows-12">
                  {DEFAULT_PERIODS.map((p) => (
                    <div key={p.period}
                      className="border-b border-[var(--border)] last:border-b-0"
                      style={{ height: rowHeight }} />
                  ))}
                </div>
                <div className="absolute inset-[2px] pointer-events-none">
                  {daySessions.map((s) => {
                    if (!s.course) return null
                    return (
                      <div key={s.id} className="pointer-events-auto">
                        <CourseCard session={s} course={s.course}
                          onClick={() => onSessionClick?.(s, s.course!)} />
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
