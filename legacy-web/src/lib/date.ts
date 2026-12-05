/**
 * 日期工具函数
 * 统一用本地时区，存储格式为 YYYY-MM-DD
 */

/** 获取某天的 YYYY-MM-DD 字符串 */
export function formatDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 今天的 YYYY-MM-DD */
export function todayStr(): string {
  return formatDate(new Date())
}

/**
 * 给定日期，返回所在周的周一日期（Date 对象）
 * JS getDay(): 0=周日, 1=周一, ... 6=周六
 */
export function getMondayOf(d: Date): Date {
  const day = d.getDay()
  const diff = day === 0 ? -6 : 1 - day
  const monday = new Date(d)
  monday.setDate(d.getDate() + diff)
  monday.setHours(0, 0, 0, 0)
  return monday
}

/** 周一 → 周日 共 7 天的日期数组（YYYY-MM-DD） */
export function getWeekDates(weekMonday: Date): string[] {
  const arr: string[] = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekMonday)
    d.setDate(weekMonday.getDate() + i)
    arr.push(formatDate(d))
  }
  return arr
}

/** 上一周周一 */
export function prevWeekMonday(currentMonday: Date): Date {
  const d = new Date(currentMonday)
  d.setDate(d.getDate() - 7)
  return d
}

/** 下一周周一 */
export function nextWeekMonday(currentMonday: Date): Date {
  const d = new Date(currentMonday)
  d.setDate(d.getDate() + 7)
  return d
}

/**
 * 今天是学期的第几周
 * @param semesterStart YYYY-MM-DD，学期第 1 周周一
 */
export function getWeekNumber(semesterStart: string, today: Date = new Date()): number {
  const start = new Date(semesterStart)
  const monday = getMondayOf(today)
  const diffMs = monday.getTime() - start.getTime()
  const diffWeeks = Math.round(diffMs / (7 * 86400000))
  return diffWeeks + 1
}

/**
 * 根据学期起始日和周次，算出该周的周一日期
 */
export function getMondayOfWeek(semesterStart: string, weekNum: number): Date {
  const start = new Date(semesterStart)
  const monday = new Date(start)
  monday.setDate(start.getDate() + (weekNum - 1) * 7)
  return monday
}

/** YYYY-MM-DD → Date（本地时区零点） */
export function parseDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}

/** 某天加减天数，返回 YYYY-MM-DD */
export function addDays(dateStr: string, days: number): string {
  const d = parseDate(dateStr)
  d.setDate(d.getDate() + days)
  return formatDate(d)
}

const weekdayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
export function weekdayName(dateStr: string): string {
  const d = parseDate(dateStr)
  return weekdayNames[d.getDay()]
}

const SHORT_WEEKDAY = ['日', '一', '二', '三', '四', '五', '六']
export function shortWeekday(dateStr: string): string {
  const d = parseDate(dateStr)
  return SHORT_WEEKDAY[d.getDay()]
}
