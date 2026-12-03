/**
 * OKR 纯函数：进度计算与周期区间
 * 只做计算，不访问数据库
 */

import type { KeyResult, Objective, OkrPeriodType, Semester } from '@/db/schema'
import { addDays, formatDate, parseDate } from './date'

export const OKR_PERIOD_TYPES: { v: OkrPeriodType; label: string }[] = [
  { v: 'semester', label: '跟随学期' },
  { v: 'quarter', label: '按季度' },
  { v: 'custom', label: '自定义' },
]

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0
  return Math.min(1, Math.max(0, value))
}

/** 单条 KR 的完成度 0..1；目标值小于起始值时按递减型处理 */
export function krProgress(kr: KeyResult): number {
  const span = kr.targetValue - kr.startValue
  if (span === 0) return kr.currentValue >= kr.targetValue ? 1 : 0
  return clamp01((kr.currentValue - kr.startValue) / span)
}

/** O 的总进度：所有 KR 等权平均；没有 KR 视为 0 */
export function objectiveProgress(krs: KeyResult[]): number {
  if (krs.length === 0) return 0
  const sum = krs.reduce((acc, kr) => acc + krProgress(kr), 0)
  return sum / krs.length
}

/** 当前学期区间；没有学期时返回 null */
export function semesterRange(semester: Semester | undefined): { start: string; end: string } | null {
  if (!semester) return null
  return {
    start: semester.startDate,
    end: addDays(semester.startDate, semester.totalWeeks * 7 - 1),
  }
}

/** 某天所在自然季度的首末日 */
export function quarterRange(dateStr: string): { start: string; end: string; label: string } {
  const date = parseDate(dateStr)
  const year = date.getFullYear()
  const quarter = Math.floor(date.getMonth() / 3) + 1
  const firstMonth = (quarter - 1) * 3
  const start = new Date(year, firstMonth, 1)
  const end = new Date(year, firstMonth + 3, 0)
  return {
    start: formatDate(start),
    end: formatDate(end),
    label: `${year} Q${quarter}`,
  }
}

/** 距离结束还有多少天，已结束为负数 */
export function daysLeft(endDate: string, today: string): number {
  return Math.round((parseDate(endDate).getTime() - parseDate(today).getTime()) / 86400000)
}

/** 「12月1日 – 12月31日」；跨年时带上年份 */
export function formatShortRange(start: string, end: string): string {
  const s = parseDate(start)
  const e = parseDate(end)
  const md = (d: Date) => `${d.getMonth() + 1}月${d.getDate()}日`
  if (s.getFullYear() !== e.getFullYear()) {
    return `${s.getFullYear()}年${md(s)} – ${e.getFullYear()}年${md(e)}`
  }
  return `${md(s)} – ${md(e)}`
}

export type ObjectiveStatus = 'done' | 'expired' | 'active'

/** 完成优先于过期：已达成 100% 的目标即使超期也显示完成 */
export function objectiveStatus(objective: Objective, krs: KeyResult[], today: string): ObjectiveStatus {
  if (objectiveProgress(krs) >= 1) return 'done'
  if (daysLeft(objective.endDate, today) < 0) return 'expired'
  return 'active'
}
