import { useMemo } from 'react'
import type { Course, CourseSession } from '@/db/schema'
import { DEFAULT_PERIODS } from '@/lib/periods'
import { getWeekDates, shortWeekday, parseDate, todayStr } from '@/lib/date'
import { CourseCard } from '../course/CourseCard'

interface WeekGridProps {
  weekMonday: Date
  sessions: (CourseSession & { course?: Course })[]
  onSessionClick?: (session: CourseSession, course: Course) => void
}

export function WeekGrid({ weekMonday, sessions, onSessionClick }: WeekGridProps) {
  const weekDates = useMemo(() => getWeekDates(weekMonday), [weekMonday])
  const today = todayStr()

  // 按星期分组
  const byDay = useMemo(() => {
    const map = new Map<number, (CourseSession & { course?: Course })[]>()
    for (let i = 1; i <= 7; i++) map.set(i, [])
    for (const s of sessions) {
      map.get(s.dayOfWeek)?.push(s)
    }
    return map
  }, [sessions])

  return (
    <div className="overflow-x-auto -mx-4 lg:mx-0 px-4 lg:px-0">
      <div className="min-w-[480px]">
        {/* 表头：星期 */}
        <div
          className="grid gap-[2px] mb-1"
          style={{ gridTemplateColumns: '44px repeat(7, 1fr)' }}
        >
          <div />
          {weekDates.map((dateStr) => {
            const isToday = dateStr === today
            return (
              <div
                key={dateStr}
                className={[
                  'text-center py-1 text-[13px] font-semibold',
                  isToday ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]',
                ].join(' ')}
              >
                <div>{shortWeekday(dateStr)}</div>
                <div className={['text-[11px] font-normal', isToday ? 'text-[var(--accent)]' : 'text-[var(--text-faint)]'].join(' ')}>
                  {parseDate(dateStr).getDate()}
                </div>
              </div>
            )
          })}
        </div>

        {/* 主体：左侧时间 + 7 列网格 */}
        <div className="grid gap-[2px]" style={{ gridTemplateColumns: '44px repeat(7, 1fr)' }}>
          {/* 时间列 */}
          <div className="flex flex-col">
            {DEFAULT_PERIODS.map((p) => (
              <div
                key={p.period}
                className="h-12 text-[11px] text-[var(--text-faint)] text-right pr-1 pt-0.5 tabular-nums leading-none"
              >
                {p.start.slice(0, 5)}
              </div>
            ))}
          </div>

          {/* 每天一列 */}
          {weekDates.map((dateStr, colIdx) => {
            const isToday = dateStr === today
            const dayOfWeek = colIdx + 1 // 1=周一
            const daySessions = byDay.get(dayOfWeek) ?? []

            return (
              <div
                key={dateStr}
                className={[
                  'relative rounded-block p-[2px]',
                  isToday ? 'bg-[var(--accent-soft)]' : '',
                ].join(' ')}
              >
                {/* 节次背景线 */}
                <div className="grid grid-rows-12">
                  {DEFAULT_PERIODS.map((p) => (
                    <div
                      key={p.period}
                      className="h-12 border-b border-[var(--border)] last:border-b-0"
                    />
                  ))}
                </div>
                {/* 课程块（绝对定位覆盖） */}
                <div className="absolute inset-[2px] pointer-events-none">
                  {daySessions.map((s) => {
                    if (!s.course) return null
                    return (
                      <div key={s.id} className="pointer-events-auto">
                        <CourseCard
                          session={s}
                          course={s.course}
                          onClick={() => onSessionClick?.(s, s.course!)}
                        />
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
