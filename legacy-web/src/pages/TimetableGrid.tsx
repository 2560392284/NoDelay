import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import type { Course, CourseSession } from '@/db/schema'
import { usePeriods } from '@/lib/periods'
import type { Period } from '@/lib/periods'
import { getWeekDates, weekdayName, parseDate, todayStr } from '@/lib/date'
import { CourseCard } from '@/components/course/CourseCard'
import { useAppStore } from '@/stores/useAppStore'

type SessionWithCourse = CourseSession & { course?: Course }

interface TimetableGridProps {
  weekMonday: Date
  sessions: SessionWithCourse[]
  onSessionClick?: (session: CourseSession, course: Course) => void
  /** 点击空白节次格，用该格的星期与节次预填新建课程 */
  onEmptySlotClick?: (dayOfWeek: number, period: number) => void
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

/** HH:mm → 当天分钟数 */
function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/**
 * 当前时刻在网格中的纵向位置（px）
 * 上课前或当天课程结束后返回 null，不画线
 */
function nowOffset(periods: Period[], nowMin: number, rowHeight: number): number | null {
  if (periods.length === 0) return null
  if (nowMin < toMinutes(periods[0].start)) return null
  if (nowMin > toMinutes(periods[periods.length - 1].end)) return null

  for (let i = 0; i < periods.length; i++) {
    const start = toMinutes(periods[i].start)
    const end = toMinutes(periods[i].end)
    if (nowMin < end) {
      // 落在两节之间的空档里，贴在该节顶部
      if (nowMin <= start) return i * rowHeight
      return i * rowHeight + ((nowMin - start) / (end - start)) * rowHeight
    }
  }
  return null
}

function currentMinutes(): number {
  const d = new Date()
  return d.getHours() * 60 + d.getMinutes()
}

export default function TimetableGrid({ weekMonday, sessions, onSessionClick, onEmptySlotClick, isDesktop }: TimetableGridProps) {
  const showWeekend = useAppStore((s) => s.showWeekend)
  // 周末没课时只渲染周一到周五
  const weekDates = useMemo(() => {
    const all = getWeekDates(weekMonday)
    return showWeekend ? all : all.slice(0, 5)
  }, [weekMonday, showWeekend])
  const today = todayStr()
  const periods = usePeriods()
  const totalPeriods = periods.length
  const rowHeight = 56

  // 每分钟刷新一次，让「当前时刻线」跟着走
  const [nowMin, setNowMin] = useState(currentMinutes)
  useEffect(() => {
    const id = window.setInterval(() => setNowMin(currentMinutes()), 60_000)
    return () => window.clearInterval(id)
  }, [])
  const nowTop = nowOffset(periods, nowMin, rowHeight)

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
  // 滚动容器有 px-4 内边距，吸附点要让开「内边距 + 冻结时间列」，列边界才刚好贴在时间列右缘
  const edgePad = timeColWidth + 16

  // 移动端首次进入 / 切换周时，把「今天」那一列滚到时间列右侧，避免打开课表看不到今天
  const scrollRef = useRef<HTMLDivElement>(null)
  const todayColRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isDesktop) return
    const scroller = scrollRef.current
    if (!scroller) return
    const col = todayColRef.current
    // 这一周没有「今天」时回到周一，避免沿用上一周的滚动位置
    scroller.scrollTo({ left: col ? Math.max(0, col.offsetLeft - edgePad) : 0 })
  }, [weekMonday, isDesktop, edgePad, showWeekend])

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        className={isDesktop ? '' : 'overflow-x-auto -mx-4 px-4 snap-x snap-mandatory'}
        style={isDesktop ? undefined : { scrollPaddingLeft: edgePad }}
      >
      <div className={isDesktop ? '' : showWeekend ? 'min-w-[620px]' : 'min-w-[460px]'}>
        {/* 表头 */}
        <div className="grid mb-1"
          style={{ gridTemplateColumns: `${timeColWidth}px repeat(${weekDates.length}, 1fr)` }}>
          {/* 移动端横滑时，时间列表头跟着吸住 */}
          <div className={isDesktop ? '' : 'sticky left-0 z-20 bg-bg'} />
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
          style={{ gridTemplateColumns: `${timeColWidth}px repeat(${weekDates.length}, 1fr)` }}>
          {/* 时间列：移动端横滑时吸在左边，始终能看到第几节 */}
          <div className={isDesktop ? 'flex flex-col' : 'flex flex-col sticky left-0 z-20 bg-bg border-r border-[var(--grid-line)]'}>
            {periods.map((p) => (
              <div key={p.period}
                className="text-center pt-1"
                style={{ height: rowHeight }}>
                <div className="text-[14px] font-semibold text-[var(--text-muted)] leading-none">{p.period}</div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums leading-[1.25] mt-1">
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
                ref={isToday ? todayColRef : undefined}
                className={[
                  'relative rounded-block p-[2px] border-l border-[var(--grid-line)]',
                  isDesktop ? '' : 'snap-start',
                ].join(' ')}
                style={isToday ? { backgroundColor: 'color-mix(in srgb, var(--today) 7%, transparent)' } : undefined}
              >
                {/* 背景行：每一格可点击，按该格的星期与节次新建课程 */}
                <div className="grid"
                  style={{
                    gridTemplateRows: `repeat(${totalPeriods}, ${rowHeight}px)`,
                  }}>
                  {periods.map((p) => (
                    <button
                      key={p.period}
                      type="button"
                      onClick={() => onEmptySlotClick?.(dayOfWeek, p.period)}
                      aria-label={`${weekdayName(dateStr)} 第 ${p.period} 节 ${p.start}-${p.end}，添加课程`}
                      className="group border-b border-[var(--grid-line)] last:border-b-0 flex items-center justify-center transition-colors hover:bg-[var(--accent-soft)]"
                    >
                      <span
                        className="opacity-0 group-hover:opacity-100 text-[var(--accent)] transition-opacity"
                        aria-hidden="true"
                      >
                        <Plus size={14} />
                      </span>
                    </button>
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

                {/* 当前时刻线：只在今天这一列、且处在有课的时段内出现 */}
                {isToday && nowTop !== null && (
                  <div
                    className="absolute left-0 right-0 z-20 pointer-events-none"
                    style={{ top: nowTop }}
                    aria-hidden="true"
                  >
                    <span className="absolute -left-1 -top-[3px] w-2 h-2 rounded-full bg-[var(--today)]" />
                    <div className="h-[2px] bg-[var(--today)]" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
      </div>
      {/* 移动端右缘渐隐：提示右边还有几天可以滑 */}
      {!isDesktop && (
        <>
          {/* 左缘补一条底色，盖住滚动容器 16px 内边距里透出的课程块（容器本身在 px-4 内，所以要 -left-4 出血） */}
          <div className="pointer-events-none absolute inset-y-0 -left-4 w-4 bg-bg" aria-hidden="true" />
          <div
            className="pointer-events-none absolute inset-y-0 -right-4 w-5 bg-gradient-to-l from-[var(--bg)] to-transparent"
            aria-hidden="true"
          />
        </>
      )}
    </div>
  )
}
