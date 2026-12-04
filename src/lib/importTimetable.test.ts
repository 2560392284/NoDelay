import { describe, expect, it } from 'vitest'
import { buildWeekArray, parseTimetableText } from './importTimetable'

const options = { totalWeeks: 20, maxPeriod: 12 }

describe('parseTimetableText', () => {
  it('解析制表符分隔的一行，地点和教师分开', () => {
    const result = parseTimetableText('高等数学\t周一\t1-2节\t1-16周\t教A301\t王老师', options)
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0]).toMatchObject({
      name: '高等数学',
      dayOfWeek: 1,
      startPeriod: 1,
      endPeriod: 2,
      startWeek: 1,
      endWeek: 16,
      parity: 'all',
      location: '教A301',
      teacher: '王老师',
    })
    expect(result.skipped).toHaveLength(0)
  })

  it('一行多个星期会拆成多条记录，并识别单周', () => {
    const result = parseTimetableText(
      '大学英语 周一、周三 第1,2节 2-18周(单) 外语楼305 李老师',
      options,
    )
    expect(result.rows.map((row) => row.dayOfWeek)).toEqual([1, 3])
    expect(result.rows[0]).toMatchObject({ startPeriod: 1, endPeriod: 2, startWeek: 2, endWeek: 18, parity: 'odd' })
    expect(result.rows[0].location).toBe('外语楼305')
    expect(result.rows[0].teacher).toBe('李老师')
  })

  it('识别双周与「星期一」写法', () => {
    const result = parseTimetableText('线性代数 星期一 3-4节 3-15周（双） A楼201 陈教授', options)
    expect(result.rows[0]).toMatchObject({ dayOfWeek: 1, parity: 'even', startWeek: 3, endWeek: 15 })
  })

  it('兼容全角数字与破折号', () => {
    const result = parseTimetableText('概率论　周二　５-６节　１-１６周　教B204', options)
    expect(result.rows[0]).toMatchObject({
      name: '概率论',
      dayOfWeek: 2,
      startPeriod: 5,
      endPeriod: 6,
      startWeek: 1,
      endWeek: 16,
    })
  })

  it('课程名里的「单片机」不会被当成单周', () => {
    const result = parseTimetableText('单片机原理 周二 3-4节 1-16周 实验楼102 张老师', options)
    expect(result.rows[0]).toMatchObject({ name: '单片机原理', parity: 'all' })
  })

  it('没有周次时按整学期处理，不产生提示', () => {
    const result = parseTimetableText('体育 周四 5-6节 操场', options)
    expect(result.rows[0]).toMatchObject({ startWeek: 1, endWeek: 20, issues: [] })
    expect(result.rows[0].location).toBe('操场')
  })

  it('节次和周次越界时截断并标记问题', () => {
    const result = parseTimetableText('自习 周日 13-14节 1-30周 图书馆', options)
    expect(result.rows[0]).toMatchObject({ dayOfWeek: 7, startPeriod: 12, endPeriod: 12, endWeek: 20 })
    expect(result.rows[0].issues).toHaveLength(2)
  })

  it('缺少星期或节次的行会记录原因并跳过', () => {
    const result = parseTimetableText('高等数学 1-2节 教A301\n大学英语 周三 教B205', options)
    expect(result.rows).toHaveLength(0)
    expect(result.skipped.map((item) => item.line)).toEqual([1, 2])
    expect(result.skipped[0].reason).toContain('星期')
    expect(result.skipped[1].reason).toContain('节次')
  })

  it('表头行静默忽略', () => {
    const result = parseTimetableText('课程名称 星期 节次 周次 地点 教师', options)
    expect(result.rows).toHaveLength(0)
    expect(result.skipped).toHaveLength(0)
  })

  it('完全重复的行只保留一条', () => {
    const line = '高等数学\t周一\t1-2节\t1-16周\t教A301\t王老师'
    const result = parseTimetableText(`${line}\n${line}`, options)
    expect(result.rows).toHaveLength(1)
    expect(result.duplicates).toBe(1)
  })

  it('结果按星期和节次排序', () => {
    const result = parseTimetableText(
      ['英语 周五 5-6节 1-16周', '数学 周一 3-4节 1-16周', '物理 周一 1-2节 1-16周'].join('\n'),
      options,
    )
    expect(result.rows.map((row) => row.name)).toEqual(['物理', '数学', '英语'])
  })

  it('OCR 拆开的地点字与编号会拼回一个词', () => {
    const result = parseTimetableText('高等数学 周一 1-2节 教 A301 王老师', options)
    expect(result.rows[0]).toMatchObject({
      name: '高等数学',
      location: '教A301',
      teacher: '王老师',
    })
  })

  it('只有教师没有地点时不会被误判成地点', () => {
    const result = parseTimetableText('大学英语 周三 3-4节 李老师', options)
    expect(result.rows[0]).toMatchObject({ name: '大学英语', teacher: '李老师', location: '' })
  })

  it('裸地点字不会抢占后面的楼栋编号', () => {
    const result = parseTimetableText('数据结构 周五 5-6节 教 A305', options)
    expect(result.rows[0]).toMatchObject({ name: '数据结构', location: '教A305' })
  })
})

describe('buildWeekArray', () => {
  it('覆盖整学期返回 undefined，表示每周都上', () => {
    expect(buildWeekArray({ startWeek: 1, endWeek: 20, parity: 'all' }, 20)).toBeUndefined()
  })

  it('按区间生成周次数组', () => {
    expect(buildWeekArray({ startWeek: 1, endWeek: 4, parity: 'all' }, 20)).toEqual([1, 2, 3, 4])
  })

  it('单双周在区间内过滤', () => {
    expect(buildWeekArray({ startWeek: 1, endWeek: 8, parity: 'odd' }, 20)).toEqual([1, 3, 5, 7])
    expect(buildWeekArray({ startWeek: 1, endWeek: 8, parity: 'even' }, 20)).toEqual([2, 4, 6, 8])
  })

  it('整学期单周不会被当成每周都上', () => {
    expect(buildWeekArray({ startWeek: 1, endWeek: 20, parity: 'odd' }, 20)).toEqual([1, 3, 5, 7, 9, 11, 13, 15, 17, 19])
  })
})
