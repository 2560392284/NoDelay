import { describe, expect, it } from 'vitest'
import { describeOcrError, describeOcrProgress, normalizeOcrText } from './ocr'

describe('normalizeOcrText', () => {
  it('合并单字片段，并把星期拆成独立字段', () => {
    expect(normalizeOcrText('高 等 数 学 周 一 1-2 节')).toBe('高等数学 周一 1-2 节')
  })

  it('保留字段之间的空格，去掉行首行尾和空行', () => {
    expect(normalizeOcrText('  高等数学   周一  教A301  \n\n 李 老 师 \n')).toBe('高等数学 周一 教A301\n李老师')
  })

  it('纯标点只作分隔，不留下标点词', () => {
    expect(normalizeOcrText('星 期 一 ， 第 一 节')).toBe('星期一 第一节')
    expect(normalizeOcrText('数 学 ， 周 一')).toBe('数学 周一')
  })

  it('把粘在课程名后面的教师名拆开', () => {
    expect(normalizeOcrText('高 等 数 学 王 老 师')).toBe('高等数学 王老师')
  })

  it('把粘在课程名后面的地点字拆开，编号合并成一个词', () => {
    expect(normalizeOcrText('高 等 数 学 教 A 3 0 1')).toBe('高等数学 教 A301')
  })

  it('三个以上连续数字合并，两个数字保持分开', () => {
    expect(normalizeOcrText('教 3 0 1')).toBe('教 301')
    expect(normalizeOcrText('第 1 2 周')).toBe('第 1 2 周')
  })

  it('无意义的符号片段会被清掉，区间连接符保留', () => {
    expect(normalizeOcrText('人 @@ 目标 。 打卡')).toBe('人 目标 打卡')
    expect(normalizeOcrText('第 1 - 2 节')).toBe('第 1 - 2 节')
  })
})

describe('describeOcrProgress', () => {
  it('把识别阶段映射到 60-100 的区间', () => {
    expect(describeOcrProgress('recognizing text', 0)).toEqual({ label: '识别文字', percent: 60 })
    expect(describeOcrProgress('recognizing text', 1)).toEqual({ label: '识别文字', percent: 100 })
    expect(describeOcrProgress('recognizing text', 0.5)).toEqual({ label: '识别文字', percent: 80 })
  })

  it('下载语言包阶段给出专门的提示', () => {
    expect(describeOcrProgress('loading language traineddata', 0.5)).toEqual({
      label: '下载中文语言包',
      percent: 40,
    })
  })

  it('未知状态和越界数值不会产生异常百分比', () => {
    expect(describeOcrProgress('something else', 2)).toEqual({ label: '正在处理', percent: 100 })
    expect(describeOcrProgress('something else', -1)).toEqual({ label: '正在处理', percent: 0 })
  })
})

describe('describeOcrError', () => {
  it('网络错误提示检查网络', () => {
    expect(describeOcrError(new Error('Failed to fetch'))).toContain('网络')
    expect(describeOcrError(new Error('NetworkError when attempting to fetch resource.'))).toContain('网络')
  })

  it('其他错误给出通用提示', () => {
    expect(describeOcrError(new Error('boom'))).toBe('识别失败，请重试')
    expect(describeOcrError('not an error')).toBe('识别失败，请重试')
  })
})
