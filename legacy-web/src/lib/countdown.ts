/**
 * 倒数日计算
 * 所有比较都在本地时区按「天」进行，忽略时分秒
 */

/** 取某年某月的最后一天 */
function lastDayOfMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate()
}

/** 归一到本地零点 */
function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

/** 两个本地日期相差的天数（to - from） */
export function diffDays(from: Date, to: Date): number {
  const ms = startOfDay(to).getTime() - startOfDay(from).getTime()
  return Math.round(ms / 86400000)
}

/**
 * 计算倒数日的目标日期
 * 每年重复时取今年的月日，已过则滚到明年；2 月 29 日在平年落到 2 月 28 日
 */
export function resolveCountdownDate(
  dateStr: string,
  repeatYearly: boolean,
  today: Date = new Date()
): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!repeatYearly) return new Date(y, m - 1, d)

  const monthIndex = m - 1
  const occurrenceIn = (year: number) =>
    new Date(year, monthIndex, Math.min(d, lastDayOfMonth(year, monthIndex)))

  const base = startOfDay(today)
  const thisYear = occurrenceIn(base.getFullYear())
  return diffDays(base, thisYear) < 0 ? occurrenceIn(base.getFullYear() + 1) : thisYear
}

/** 距离目标日期还有多少天：正数未来、0 今天、负数已过去 */
export function daysUntil(dateStr: string, repeatYearly: boolean, today: Date = new Date()): number {
  return diffDays(today, resolveCountdownDate(dateStr, repeatYearly, today))
}
