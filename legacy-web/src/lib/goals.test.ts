import { describe, expect, it } from 'vitest'
import type { Goal, GoalCheckin } from '@/db/schema'
import {
  countInPeriod,
  isDoneInPeriod,
  periodKey,
  previousPeriodDate,
  streakOf,
} from './goals'

const goal = (patch: Partial<Goal> = {}): Goal => ({
  id: 1,
  title: '背单词',
  period: 'day',
  targetCount: 1,
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-01T00:00:00.000Z',
  ...patch,
})

const ck = (goalId: number, date: string): GoalCheckin => ({
  goalId,
  date,
  createdAt: `${date}T09:00:00.000Z`,
})

describe('periodKey', () => {
  it('日目标按日期本身归组', () => {
    expect(periodKey('2026-12-03', 'day')).toBe('2026-12-03')
  })

  it('周目标归到该周周一', () => {
    // 2026-12-03 是周四，所在周周一是 2026-11-30
    expect(periodKey('2026-12-03', 'week')).toBe('2026-11-30')
    expect(periodKey('2026-11-30', 'week')).toBe('2026-11-30')
    // 周日归到同一周的周一，而不是下一周
    expect(periodKey('2026-12-06', 'week')).toBe('2026-11-30')
  })

  it('月目标归到年月', () => {
    expect(periodKey('2026-12-31', 'month')).toBe('2026-12')
  })
})

describe('previousPeriodDate', () => {
  it('按周期类型退一格', () => {
    expect(previousPeriodDate('2026-12-03', 'day')).toBe('2026-12-02')
    expect(previousPeriodDate('2026-12-03', 'week')).toBe('2026-11-26')
    expect(previousPeriodDate('2026-12-03', 'month')).toBe('2026-11-03')
  })

  it('月末退一个月会落到该月最后一天', () => {
    expect(periodKey(previousPeriodDate('2026-03-31', 'month'), 'month')).toBe('2026-02')
  })
})

describe('countInPeriod', () => {
  const checkins = [ck(1, '2026-12-01'), ck(1, '2026-12-03'), ck(2, '2026-12-03')]

  it('只统计同目标、同周期的打卡', () => {
    expect(countInPeriod(checkins, 1, '2026-12-03', 'day')).toBe(1)
    expect(countInPeriod(checkins, 1, '2026-12-03', 'week')).toBe(2)
    expect(countInPeriod(checkins, 2, '2026-12-03', 'week')).toBe(1)
  })
})

describe('isDoneInPeriod', () => {
  it('计数型目标要打满次数才算完成', () => {
    const target = goal({ period: 'week', targetCount: 2 })
    expect(isDoneInPeriod(target, [ck(1, '2026-12-01')], '2026-12-03')).toBe(false)
    expect(isDoneInPeriod(target, [ck(1, '2026-12-01'), ck(1, '2026-12-02')], '2026-12-03')).toBe(true)
  })
})

describe('streakOf', () => {
  it('连续每天打卡累加', () => {
    const checkins = [ck(1, '2026-12-01'), ck(1, '2026-12-02'), ck(1, '2026-12-03')]
    expect(streakOf(goal(), checkins, '2026-12-03')).toBe(3)
  })

  it('今天还没打卡时不清零，从昨天往前数', () => {
    const checkins = [ck(1, '2026-12-01'), ck(1, '2026-12-02')]
    expect(streakOf(goal(), checkins, '2026-12-03')).toBe(2)
  })

  it('中间断一天则只算断点之后的', () => {
    const checkins = [ck(1, '2026-11-30'), ck(1, '2026-12-02'), ck(1, '2026-12-03')]
    expect(streakOf(goal(), checkins, '2026-12-03')).toBe(2)
  })

  it('计数型按周期是否打满次数计算连续', () => {
    const weekly = goal({ period: 'week', targetCount: 2 })
    const checkins = [
      ck(1, '2026-11-23'), ck(1, '2026-11-25'), // 上一周打满
      ck(1, '2026-11-30'), ck(1, '2026-12-01'), // 本周打满
    ]
    expect(streakOf(weekly, checkins, '2026-12-03')).toBe(2)
  })

  it('本周没打满时，连续数停在上一个打满的周期', () => {
    const weekly = goal({ period: 'week', targetCount: 2 })
    const checkins = [
      ck(1, '2026-11-23'), ck(1, '2026-11-25'),
      ck(1, '2026-11-30'), // 本周只打了 1 次
    ]
    expect(streakOf(weekly, checkins, '2026-12-03')).toBe(1)
  })

  it('没有任何记录时为 0', () => {
    expect(streakOf(goal(), [], '2026-12-03')).toBe(0)
  })
})
