import { useMemo } from 'react'
import type { Course, CourseSession } from '@/db/schema'
import { usePeriods } from '@/lib/periods'
import { getWeekDates, weekdayName, parseDate, todayStr } from '@/lib/date'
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
  const periods = usePeriods()
  const totalPeriods = periods.length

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

  const timeColWidth = isDesktop ? 52 : 42
  const rowHeight = 56

  return (
    <div className={isDesktop ? '' : 'overflow-x-auto -mx-4 px-4'}>
      <div className={isDesktop ? '' : 'min-w-[620px]'}>
        {/* 表头 */}
        <div className="grid mb-1"
          style={{ gridTemplateColumns: `${timeColWidth}px repeat(7, 1fr)` }}>
          <div />
          {weekDates.map((dateStr) => {
            const isToday = dateStr === today
            const d = parseDate(dateStr)
            return (
              <div key={dateStr} className="text-center pb-1.5">
                <div className={[
                  'text-[15px] font-semibold leading-tight',
                  isToday ? 'text-[var(--today)]' : 'text-[var(--text)]',
                ].join(' ')}>
                  {weekdayName(dateStr)}
                </div>
                <div className={[
                  'text-[11px] tabular-nums leading-tight mt-0.5',
                  isToday ? 'text-[var(--today)]' : 'text-[var(--text-faint)]',
                ].join(' ')}>
                  {d.getMonth() + 1}/{d.getDate()}
                </div>
              </div>
            )
          })}
        </div>

        {/* 主体 */}
        <div className="grid"
          style={{ gridTemplateColumns: `${timeColWidth}px repeat(7, 1fr)` }}>
          {/* 时间列 */}
          <div className="flex flex-col">
            {periods.map((p) => (
              <div key={p.period}
                className="text-center pt-1"
                style={{ height: rowHeight }}>
                <div className="text-[14px] font-semibold text-[var(--text-muted)] leading-none">{p.period}</div>
                <div className="text-[9px] text-[var(--text-faint)] tabular-nums leading-[1.35] mt-1">
                  <div>{p.start}</div>
                  <div>{p.end}</div>
                </div>
              </div>
            ))}
          </div>

          {/* 每天一列 */}
          {weekDates.map((dateStr, colIdx) => {
            const isToday = dateStr === today
            const dayOfWeek = colIdx + 1
            const layouts = dayLayouts.get(dayOfWeek) ?? []

            return (
              <div
                key={dateStr}
                className="relative rounded-block p-[2px] border-l border-[var(--grid-line)]"
                style={isToday ? { backgroundColor: 'color-mix(in srgb, var(--today) 7%, transparent)' } : undefined}
              >
                {/* 背景行 */}
                <div className="grid"
                  style={{
                    gridTemplateRows: `repeat(${totalPeriods}, ${rowHeight}px)`,
                  }}>
                  {periods.map((p) => (
                    <div key={p.period}
                      className="border-b border-[var(--grid-line)] last:border-b-0"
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
                          highlight={isToday}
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
