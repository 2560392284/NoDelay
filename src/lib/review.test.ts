import { describe, expect, it } from 'vitest'
import {
  buildReviewStats,
  buildReviewTemplate,
  formatMinutes,
  formatRangeLabel,
  monthRangeOf,
  rangeFromStart,
  shiftPeriodDate,
  startOfPeriod,
  weekRangeOf,
} from './review'
import type { Diary, GoalCheckin, PomodoroSession, Todo } from '@/db/schema'

const now = '2026-12-03T02:00:00.000Z'
const localIso = (y: number, m: number, d: number, hour = 10) =>
  new Date(y, m - 1, d, hour).toISOString()

function makeTodo(overrides: Partial<Todo>): Todo {
  return {
    title: '测试待办',
    scope: 'daily',
    dueDate: '2026-12-03',
    priority: 1,
    done: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

function makePomodoro(overrides: Partial<PomodoroSession>): PomodoroSession {
  return {
    startedAt: localIso(2026, 12, 3),
    plannedMinutes: 25,
    mode: 'focus',
    completed: true,
    interrupted: false,
    createdAt: now,
    ...overrides,
  }
}

function makeCheckin(date: string): GoalCheckin {
  return { goalId: 1, date, createdAt: now }
}

function makeDiary(date: string, mood: Diary['mood']): Diary {
  return { date, content: '测试日记', mood, createdAt: now, updatedAt: now }
}

describe('周期计算', () => {
  it('按周一起点计算一周范围', () => {
    expect(weekRangeOf('2026-12-03')).toEqual({ start: '2026-11-30', end: '2026-12-06' })
  })

  it('按月首末计算一月范围', () => {
    expect(monthRangeOf('2026-12-15')).toEqual({ start: '2026-12-01', end: '2026-12-31' })
  })

  it('切换周期时保留所在日期', () => {
    expect(startOfPeriod('week', '2026-12-03')).toBe('2026-11-30')
    expect(startOfPeriod('month', '2026-12-31')).toBe('2026-12-01')
  })

  it('前后移动周期并保留月内日号', () => {
    expect(shiftPeriodDate('week', '2026-11-30', 1)).toBe('2026-12-07')
    expect(shiftPeriodDate('week', '2026-11-30', -1)).toBe('2026-11-23')
    expect(shiftPeriodDate('month', '2026-12-03', 1)).toBe('2027-01-03')
    expect(shiftPeriodDate('month', '2026-12-03', -1)).toBe('2026-11-03')
    // 月末收敛，避免 1 月 31 日加一个月溢出到 3 月
    expect(shiftPeriodDate('month', '2026-01-31', 1)).toBe('2026-02-28')
    expect(shiftPeriodDate('month', '2026-03-31', -1)).toBe('2026-02-28')
  })

  it('由起点还原月末，二月按当年天数', () => {
    expect(rangeFromStart('month', '2026-02-01').end).toBe('2026-02-28')
    expect(rangeFromStart('week', '2026-12-01').end).toBe('2026-12-07')
  })
})

describe('周期标签', () => {
  it('同月、跨月、跨年分别格式化', () => {
    expect(formatRangeLabel('week', { start: '2026-12-01', end: '2026-12-07' })).toBe(
      '2026 年 12 月 1 日 - 7 日'
    )
    expect(formatRangeLabel('week', { start: '2026-11-30', end: '2026-12-06' })).toBe(
      '2026 年 11 月 30 日 - 12 月 6 日'
    )
    expect(formatRangeLabel('week', { start: '2026-12-28', end: '2027-01-03' })).toBe(
      '2026 年 12 月 28 日 - 2027 年 1 月 3 日'
    )
    expect(formatRangeLabel('month', { start: '2026-12-01', end: '2026-12-31' })).toBe(
      '2026 年 12 月'
    )
  })

  it('专注时长按分钟或小时展示', () => {
    expect(formatMinutes(0)).toBe('0 分钟')
    expect(formatMinutes(45)).toBe('45 分钟')
    expect(formatMinutes(60)).toBe('1 小时')
    expect(formatMinutes(90)).toBe('1 小时 30 分')
  })
})

describe('buildReviewStats', () => {
  const range = { start: '2026-12-01', end: '2026-12-07' }

  it('只统计周期内完成、完成且专注的记录', () => {
    const stats = buildReviewStats({
      range,
      todos: [
        makeTodo({ done: true, doneAt: localIso(2026, 12, 3) }),
        // 老数据没有 doneAt，用 updatedAt 回退
        makeTodo({ done: true, doneAt: undefined, updatedAt: localIso(2026, 12, 5) }),
        makeTodo({ done: true, doneAt: localIso(2026, 11, 20) }),
        makeTodo({ done: false, updatedAt: localIso(2026, 12, 4) }),
      ],
      pomodoros: [
        makePomodoro({ actualMinutes: 30, startedAt: localIso(2026, 12, 3) }),
        makePomodoro({ actualMinutes: undefined, plannedMinutes: 25, startedAt: localIso(2026, 12, 6) }),
        makePomodoro({ mode: 'shortBreak', plannedMinutes: 5, startedAt: localIso(2026, 12, 3) }),
        makePomodoro({ completed: false, startedAt: localIso(2026, 12, 3) }),
        makePomodoro({ startedAt: localIso(2026, 12, 10) }),
      ],
      checkins: [
        makeCheckin('2026-12-01'),
        makeCheckin('2026-12-07'),
        makeCheckin('2026-11-30'),
      ],
      diaries: [
        makeDiary('2026-12-02', 4),
        makeDiary('2026-12-06', 5),
        makeDiary('2026-11-30', 1),
      ],
    })

    expect(stats).toEqual({
      doneTodos: 2,
      focusCount: 2,
      focusMinutes: 55,
      checkins: 2,
      diaryCount: 2,
      moodAvg: 4.5,
    })
  })

  it('没有日记时平均心情为 null', () => {
    const stats = buildReviewStats({
      range,
      todos: [],
      pomodoros: [],
      checkins: [],
      diaries: [],
    })
    expect(stats.moodAvg).toBeNull()
    expect(stats.diaryCount).toBe(0)
  })
})

describe('buildReviewTemplate', () => {
  const stats = {
    doneTodos: 3,
    focusCount: 2,
    focusMinutes: 55,
    checkins: 2,
    diaryCount: 2,
    moodAvg: 4.5,
  }

  it('周总结模板写入统计与下周重点', () => {
    const text = buildReviewTemplate('week', stats)
    expect(text).toContain('本周回顾')
    expect(text).toContain('完成待办：3 项')
    expect(text).toContain('专注时长：55 分钟（2 次）')
    expect(text).toContain('平均心情 4.5')
    expect(text).toContain('下周重点：')
  })

  it('月总结模板使用本月/下月文案', () => {
    const text = buildReviewTemplate('month', stats)
    expect(text).toContain('本月回顾')
    expect(text).toContain('下月重点：')
  })
})
