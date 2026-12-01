import { useMemo } from 'react'
import type { Course, CourseSession } from '@/db/schema'
import { DEFAULT_PERIODS } from '@/lib/periods'
import { getWeekDates, shortWeekday, parseDate, todayStr } from '@/lib/date'
import { CourseCard } from '@/components/course/CourseCard'

type SessionWithCourse = CourseSession & { course?: Course }

interface TimetableGridProps {
  weekMonday: Date
  sessions: SessionWithCourse[]
  onSessionClick?: (session: CourseSession, course: Course) => void
  isDesktop?: boolean
}

interface LaidOutSession {
  session: SessionWithCourse
  /** 所在列（从 0 开始） */
  lane: number
  /** 该时间簇内的总列数 */
  laneCount: number
}

/**
 * 同日课程分栏：
 * 时间不重叠的课程归为新的一簇，各自占满整行宽度；
 * 重叠的课程在同一簇内按空闲列排布，避免互相覆盖。
 */
function layoutDay(list: SessionWithCourse[]): LaidOutSession[] {
  const sorted = [...list].sort(
    (a, b) => a.startPeriod - b.startPeriod || a.endPeriod - b.endPeriod,
  )

  const result: LaidOutSession[] = []
  let cluster: { session: SessionWithCourse; lane: number }[] = []
  let laneEnds: number[] = []

  function flush() {
    const laneCount = Math.max(1, laneEnds.length)
    for (const item of cluster) {
      result.push({ session: item.session, lane: item.lane, laneCount })
    }
    cluster = []
    laneEnds = []
  }

  for (const session of sorted) {
    // 与簇内所有课程都不重叠 → 开启新簇
    if (laneEnds.length > 0 && session.startPeriod > Math.max(...laneEnds)) {
      flush()
    }

    let lane = laneEnds.findIndex((end) => end < session.startPeriod)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(session.endPeriod)
    } else {
      laneEnds[lane] = session.endPeriod
    }
    cluster.push({ session, lane })
  }
  flush()

  return result
}

export default function TimetableGrid({ weekMonday, sessions, onSessionClick, isDesktop }: TimetableGridProps) {
  const weekDates = useMemo(() => getWeekDates(weekMonday), [weekMonday])
  const today = todayStr()
  const totalPeriods = DEFAULT_PERIODS.length

  const byDay = useMemo(() => {
    const map = new Map<number, SessionWithCourse[]>()
    for (let i = 1; i <= 7; i++) map.set(i, [])
    for (const s of sessions) {
      map.get(s.dayOfWeek)?.push(s)
    }
    return map
  }, [sessions])

  const dayLayouts = useMemo(() => {
    const map = new Map<number, LaidOutSession[]>()
    for (let i = 1; i <= 7; i++) {
      map.set(i, layoutDay(byDay.get(i) ?? []))
    }
    return map
  }, [byDay])

  const timeColWidth = isDesktop ? 48 : 40
  const rowHeight = 48

  return (
    <div className={isDesktop ? '' : 'overflow-x-auto -mx-4 px-4'}>
      <div className={isDesktop ? '' : 'min-w-[620px]'}>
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
            const layouts = dayLayouts.get(dayOfWeek) ?? []

            return (
              <div key={dateStr} className={[
                'relative rounded-block p-[2px]',
                isToday ? 'bg-[var(--accent-soft)]' : '',
              ].join(' ')}>
                {/* 背景行 */}
                <div className="grid"
                  style={{
                    gridTemplateRows: `repeat(${totalPeriods}, ${rowHeight}px)`,
                  }}>
                  {DEFAULT_PERIODS.map((p) => (
                    <div key={p.period}
                      className="border-b border-[var(--border)] last:border-b-0"
                    />
                  ))}
                </div>

                {/* 课程块：按时间百分比定位，重叠时自动分列 */}
                <div className="absolute inset-[2px] pointer-events-none">
                  {layouts.map(({ session: s, lane, laneCount }) => {
                    if (!s.course) return null
                    const span = s.endPeriod - s.startPeriod + 1
                    const top = ((s.startPeriod - 1) / totalPeriods) * 100
                    const height = (span / totalPeriods) * 100
                    return (
                      <div
                        key={s.id}
                        className="absolute p-[1px] pointer-events-auto"
                        style={{
                          top: `${top}%`,
                          height: `${height}%`,
                          left: `${(lane / laneCount) * 100}%`,
                          width: `${100 / laneCount}%`,
                        }}
                      >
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
