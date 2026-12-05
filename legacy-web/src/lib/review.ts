import { addDays, formatDate, getMondayOf, parseDate } from './date'
import type { Diary, GoalCheckin, PomodoroSession, ReviewPeriod, Todo } from '@/db/schema'

export interface DateRange {
  /** YYYY-MM-DD */
  start: string
  /** YYYY-MM-DD */
  end: string
}

/** 某日期所在周（周一起）的起止 */
export function weekRangeOf(dateStr: string): DateRange {
  const start = formatDate(getMondayOf(parseDate(dateStr)))
  return { start, end: addDays(start, 6) }
}

/** 某日期所在月的起止 */
export function monthRangeOf(dateStr: string): DateRange {
  const d = parseDate(dateStr)
  return {
    start: formatDate(new Date(d.getFullYear(), d.getMonth(), 1)),
    end: formatDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  }
}

export function rangeOf(period: ReviewPeriod, dateStr: string): DateRange {
  return period === 'week' ? weekRangeOf(dateStr) : monthRangeOf(dateStr)
}

/** 周期起点：周为周一，月为 1 号 */
export function startOfPeriod(period: ReviewPeriod, dateStr: string): string {
  return rangeOf(period, dateStr).start
}

/** 由周期起点还原起止，用于编辑已保存的总结 */
export function rangeFromStart(period: ReviewPeriod, startDate: string): DateRange {
  if (period === 'week') return { start: startDate, end: addDays(startDate, 6) }
  const d = parseDate(startDate)
  return {
    start: startDate,
    end: formatDate(new Date(d.getFullYear(), d.getMonth() + 1, 0)),
  }
}

/** 前后移动一个周期，返回仍落在目标周期内的一天；月末自动收敛，避免 1 月 31 日跳到 3 月 */
export function shiftPeriodDate(period: ReviewPeriod, dateStr: string, delta: number): string {
  if (period === 'week') return addDays(dateStr, delta * 7)
  const d = parseDate(dateStr)
  const target = new Date(d.getFullYear(), d.getMonth() + delta, 1)
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate()
  target.setDate(Math.min(d.getDate(), lastDay))
  return formatDate(target)
}

/** 2026 年 12 月 1 日 - 7 日 / 2026 年 11 月 30 日 - 12 月 6 日 / 2026 年 12 月 */
export function formatRangeLabel(period: ReviewPeriod, range: DateRange): string {
  const [sy, sm, sd] = range.start.split('-').map(Number)
  if (period === 'month') return `${sy} 年 ${sm} 月`

  const [ey, em, ed] = range.end.split('-').map(Number)
  if (sy !== ey) return `${sy} 年 ${sm} 月 ${sd} 日 - ${ey} 年 ${em} 月 ${ed} 日`
  if (sm !== em) return `${sy} 年 ${sm} 月 ${sd} 日 - ${em} 月 ${ed} 日`
  return `${sy} 年 ${sm} 月 ${sd} 日 - ${ed} 日`
}

/** 45 → 45 分钟；90 → 1 小时 30 分 */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} 分钟`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m > 0 ? `${h} 小时 ${m} 分` : `${h} 小时`
}

export interface ReviewStats {
  doneTodos: number
  focusCount: number
  focusMinutes: number
  checkins: number
  diaryCount: number
  /** 该周期内日记的平均心情，没有日记时为 null */
  moodAvg: number | null
}

/** ISO 时间戳 → 本地日期，避免跨零点时按 UTC 日期算错 */
function localDateOf(iso: string): string {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso.slice(0, 10) : formatDate(d)
}

export function buildReviewStats(input: {
  todos: Todo[]
  pomodoros: PomodoroSession[]
  checkins: GoalCheckin[]
  diaries: Diary[]
  range: DateRange
}): ReviewStats {
  const { todos, pomodoros, checkins, diaries, range } = input
  const inRange = (date: string) => date >= range.start && date <= range.end

  // 完成时间优先用 doneAt，老数据没有 doneAt 时回退到 updatedAt
  const doneTodos = todos.filter((todo) => {
    if (!todo.done) return false
    return inRange(localDateOf(todo.doneAt ?? todo.updatedAt))
  }).length

  const focusList = pomodoros.filter(
    (p) => p.completed && p.mode === 'focus' && inRange(localDateOf(p.startedAt))
  )
  const focusMinutes = focusList.reduce((sum, p) => sum + (p.actualMinutes ?? p.plannedMinutes), 0)

  const rangeDiaries = diaries.filter((d) => inRange(d.date))
  const moodAvg = rangeDiaries.length > 0
    ? rangeDiaries.reduce((sum, d) => sum + d.mood, 0) / rangeDiaries.length
    : null

  return {
    doneTodos,
    focusCount: focusList.length,
    focusMinutes,
    checkins: checkins.filter((c) => inRange(c.date)).length,
    diaryCount: rangeDiaries.length,
    moodAvg,
  }
}

/** 新总结的初始模板，把自动统计直接写进去，降低起步门槛 */
export function buildReviewTemplate(period: ReviewPeriod, stats: ReviewStats): string {
  const unit = period === 'week' ? '本周' : '本月'
  const next = period === 'week' ? '下周' : '下月'
  const mood = stats.moodAvg === null ? '' : `，平均心情 ${stats.moodAvg.toFixed(1)}`
  return [
    `${unit}回顾`,
    `- 完成待办：${stats.doneTodos} 项`,
    `- 专注时长：${formatMinutes(stats.focusMinutes)}（${stats.focusCount} 次）`,
    `- 目标打卡：${stats.checkins} 次`,
    `- 日记：${stats.diaryCount} 篇${mood}`,
    '',
    '做得好的：',
    '',
    '可以改进的：',
    '',
    `${unit}的收获：`,
    '',
    `${next}重点：`,
  ].join('\n')
}
