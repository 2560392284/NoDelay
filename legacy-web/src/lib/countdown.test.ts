import { describe, expect, it } from 'vitest'
import { daysUntil, diffDays, resolveCountdownDate } from './countdown'

const today = new Date(2026, 11, 1) // 2026-12-01

describe('diffDays', () => {
  it('按本地日期计算天数差，忽略时分秒', () => {
    expect(diffDays(new Date(2026, 11, 1, 23, 30), new Date(2026, 11, 2, 0, 5))).toBe(1)
    expect(diffDays(new Date(2026, 11, 2), new Date(2026, 11, 1))).toBe(-1)
  })
})

describe('daysUntil', () => {
  it('一次性事件：未来为正，过去为负，当天为 0', () => {
    expect(daysUntil('2026-12-20', false, today)).toBe(19)
    expect(daysUntil('2026-11-20', false, today)).toBe(-11)
    expect(daysUntil('2026-12-01', false, today)).toBe(0)
  })

  it('每年重复：今年还没到就取今年', () => {
    expect(daysUntil('2020-12-20', true, today)).toBe(19)
  })

  it('每年重复：今年已过就滚到明年', () => {
    expect(daysUntil('2020-01-05', true, today)).toBe(35)
  })

  it('每年重复：2 月 29 日在平年落到 2 月 28 日', () => {
    const target = resolveCountdownDate('2024-02-29', true, new Date(2026, 2, 1))
    expect(target.getFullYear()).toBe(2027)
    expect(target.getMonth()).toBe(1)
    expect(target.getDate()).toBe(28)
  })
})
