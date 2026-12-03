import { describe, expect, it } from 'vitest'
import type { KeyResult, Objective } from '@/db/schema'
import {
  clamp01,
  daysLeft,
  formatShortRange,
  krProgress,
  objectiveProgress,
  objectiveStatus,
  quarterRange,
  semesterRange,
} from './okr'

const NOW = '2026-12-03'

function kr(patch: Partial<KeyResult> = {}): KeyResult {
  return {
    id: 1,
    objectiveId: 1,
    title: 'KR',
    startValue: 0,
    targetValue: 100,
    currentValue: 0,
    createdAt: NOW,
    updatedAt: NOW,
    ...patch,
  }
}

function objective(patch: Partial<Objective> = {}): Objective {
  return {
    id: 1,
    title: 'O',
    periodType: 'quarter',
    startDate: '2026-10-01',
    endDate: '2026-12-31',
    createdAt: NOW,
    updatedAt: NOW,
    ...patch,
  }
}

describe('clamp01', () => {
  it('把进度限制在 0 到 1 之间', () => {
    expect(clamp01(-0.5)).toBe(0)
    expect(clamp01(0.5)).toBe(0.5)
    expect(clamp01(2)).toBe(1)
    expect(clamp01(Number.NaN)).toBe(0)
  })
})

describe('krProgress', () => {
  it('递增型按区间比例计算', () => {
    expect(krProgress(kr({ currentValue: 0 }))).toBe(0)
    expect(krProgress(kr({ currentValue: 50 }))).toBe(0.5)
    expect(krProgress(kr({ currentValue: 120 }))).toBe(1)
  })

  it('起点大于目标时视为递减型', () => {
    expect(krProgress(kr({ startValue: 70, targetValue: 65, currentValue: 70 }))).toBe(0)
    expect(krProgress(kr({ startValue: 70, targetValue: 65, currentValue: 67.5 }))).toBe(0.5)
    expect(krProgress(kr({ startValue: 70, targetValue: 65, currentValue: 60 }))).toBe(1)
  })

  it('起点等于目标时只分完成 / 未完成', () => {
    expect(krProgress(kr({ startValue: 10, targetValue: 10, currentValue: 9 }))).toBe(0)
    expect(krProgress(kr({ startValue: 10, targetValue: 10, currentValue: 10 }))).toBe(1)
  })
})

describe('objectiveProgress', () => {
  it('多条 KR 等权平均', () => {
    const krs = [kr({ currentValue: 100 }), kr({ currentValue: 0 })]
    expect(objectiveProgress(krs)).toBe(0.5)
  })

  it('没有 KR 时为 0', () => {
    expect(objectiveProgress([])).toBe(0)
  })
})

describe('semesterRange', () => {
  it('按学期起始日和总周数推结束日', () => {
    const range = semesterRange({
      id: 1,
      name: '2026 春',
      startDate: '2026-03-02',
      totalWeeks: 20,
      createdAt: NOW,
      updatedAt: NOW,
    })
    expect(range).toEqual({ start: '2026-03-02', end: '2026-07-19' })
  })

  it('没有学期时返回 null', () => {
    expect(semesterRange(undefined)).toBeNull()
  })
})

describe('quarterRange', () => {
  it('按自然季度切分', () => {
    expect(quarterRange('2026-02-15')).toEqual({ start: '2026-01-01', end: '2026-03-31', label: '2026 Q1' })
    expect(quarterRange('2026-12-03')).toEqual({ start: '2026-10-01', end: '2026-12-31', label: '2026 Q4' })
  })
})

describe('daysLeft', () => {
  it('同一天为 0，过期返回负数', () => {
    expect(daysLeft('2026-12-03', NOW)).toBe(0)
    expect(daysLeft('2026-12-13', NOW)).toBe(10)
    expect(daysLeft('2026-11-30', NOW)).toBe(-3)
  })
})

describe('formatShortRange', () => {
  it('同年只显示月和日', () => {
    expect(formatShortRange('2026-12-01', '2026-12-31')).toBe('12月1日 – 12月31日')
  })

  it('跨年带上年份', () => {
    expect(formatShortRange('2026-12-01', '2027-01-05')).toBe('2026年12月1日 – 2027年1月5日')
  })
})

describe('objectiveStatus', () => {
  it('进度满格优先算完成', () => {
    const o = objective({ endDate: '2026-11-01' })
    expect(objectiveStatus(o, [kr({ currentValue: 100 })], NOW)).toBe('done')
  })

  it('超期且未完成算已结束', () => {
    expect(objectiveStatus(objective({ endDate: '2026-11-01' }), [kr({ currentValue: 10 })], NOW)).toBe('expired')
  })

  it('周期内未完成算进行中', () => {
    expect(objectiveStatus(objective(), [kr({ currentValue: 10 })], NOW)).toBe('active')
  })
})
