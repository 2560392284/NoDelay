import { format, parseISO, startOfMonth, startOfWeek, subDays, subMonths, subWeeks } from 'date-fns'
import type { Goal, GoalCheckin } from '@/db/schema'

export type GoalPeriod = Goal['period']

export const GOAL_PERIODS: { v: GoalPeriod; label: string; unit: string }[] = [
  { v: 'day', label: '每天', unit: '天' },
  { v: 'week', label: '每周', unit: '周' },
  { v: 'month', label: '每月', unit: '月' },
]

export function periodLabel(period: GoalPeriod): string {
  return GOAL_PERIODS.find((p) => p.v === period)?.label ?? ''
}

export function periodUnit(period: GoalPeriod): string {
  return GOAL_PERIODS.find((p) => p.v === period)?.unit ?? ''
}

/**
 * 周期唯一标识
 * 日 → 2026-12-02；周 → 该周周一 2026-12-01；月 → 2026-12
 */
export function periodKey(dateStr: string, period: GoalPeriod): string {
  const date = parseISO(dateStr)
  if (period === 'week') return format(startOfWeek(date, { weekStartsOn: 1 }), 'yyyy-MM-dd')
  if (period === 'month') return format(startOfMonth(date), 'yyyy-MM')
  return dateStr
}

/** 退到上一个周期的同一天，用于回溯连续完成情况 */
export function previousPeriodDate(dateStr: string, period: GoalPeriod): string {
  const date = parseISO(dateStr)
  if (period === 'week') return format(subWeeks(date, 1), 'yyyy-MM-dd')
  if (period === 'month') return format(subMonths(date, 1), 'yyyy-MM-dd')
  return format(subDays(date, 1), 'yyyy-MM-dd')
}

/** 某个目标在指定日期所在周期内已打卡的次数 */
export function countInPeriod(
  checkins: GoalCheckin[],
  goalId: number,
  dateStr: string,
  period: GoalPeriod,
): number {
  const key = periodKey(dateStr, period)
  let count = 0
  for (const checkin of checkins) {
    if (checkin.goalId !== goalId) continue
    if (periodKey(checkin.date, period) === key) count++
  }
  return count
}

export function targetOf(goal: Goal): number {
  return Math.max(1, goal.targetCount)
}

/** 当前周期是否已达标 */
export function isDoneInPeriod(goal: Goal, checkins: GoalCheckin[], dateStr: string): boolean {
  if (!goal.id) return false
  return countInPeriod(checkins, goal.id, dateStr, goal.period) >= targetOf(goal)
}

/**
 * 连续达标周期数
 * 当前周期还没达标时从上一个周期往前数，避免「今天还没打卡」把历史清零
 */
export function streakOf(goal: Goal, checkins: GoalCheckin[], dateStr: string): number {
  if (!goal.id) return 0

  const counts = new Map<string, number>()
  for (const checkin of checkins) {
    if (checkin.goalId !== goal.id) continue
    const key = periodKey(checkin.date, goal.period)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  const target = targetOf(goal)
  let cursor = dateStr
  if ((counts.get(periodKey(cursor, goal.period)) ?? 0) < target) {
    cursor = previousPeriodDate(cursor, goal.period)
  }

  let streak = 0
  while ((counts.get(periodKey(cursor, goal.period)) ?? 0) >= target) {
    streak++
    cursor = previousPeriodDate(cursor, goal.period)
    // 防御异常数据导致的死循环
    if (streak > 1000) break
  }
  return streak
}
