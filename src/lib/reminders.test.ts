import { describe, expect, it } from 'vitest'
import { buildTodoReminder, dueTimestampOf } from './reminders'

describe('dueTimestampOf', () => {
  it('把日期与时刻合成当地时间的毫秒数', () => {
    const expected = new Date(2026, 11, 5, 9, 30).getTime()
    expect(dueTimestampOf({ dueDate: '2026-12-05', dueAt: '09:30' })).toBe(expected)
  })

  it('缺少日期或时刻时返回 null', () => {
    expect(dueTimestampOf({ dueDate: '2026-12-05' })).toBeNull()
    expect(dueTimestampOf({ dueAt: '09:30' })).toBeNull()
  })

  it('非法日期与非法时刻返回 null', () => {
    expect(dueTimestampOf({ dueDate: '2026-02-31', dueAt: '09:30' })).toBeNull()
    expect(dueTimestampOf({ dueDate: '2026-12-05', dueAt: '24:00' })).toBeNull()
    expect(dueTimestampOf({ dueDate: '20260605', dueAt: '09:30' })).toBeNull()
  })
})

describe('buildTodoReminder', () => {
  it('单条待办显示标题与截止时间', () => {
    expect(
      buildTodoReminder([{ title: '交高数作业', dueDate: '2026-12-05', dueAt: '23:59' }])
    ).toEqual({ title: '待办到期：交高数作业', body: '2026-12-05 23:59' })
  })

  it('多条待办聚合成一条，最多列出三个标题', () => {
    expect(
      buildTodoReminder([
        { title: 'A', dueDate: '2026-12-05', dueAt: '08:00' },
        { title: 'B', dueDate: '2026-12-05', dueAt: '08:00' },
        { title: 'C', dueDate: '2026-12-05', dueAt: '08:00' },
        { title: 'D', dueDate: '2026-12-05', dueAt: '08:00' },
      ])
    ).toEqual({ title: '4 项待办已到截止时间', body: 'A、B、C 等 4 项' })
  })
})
