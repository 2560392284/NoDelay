/**
 * 节次 ↔ 时间映射
 * 默认 12 节，可在设置页调整节数与每节起止时间，配置存 localStorage
 */

import { useSyncExternalStore } from 'react'

export interface Period {
  period: number
  start: string // 'HH:MM'
  end: string   // 'HH:MM'
}

/**
 * 12 节默认时间表：
 *   上午 1-4 节（08:00 起）
 *   下午 5-8 节（14:00 起，午休到 14:00）
 *   晚上 9-12 节（19:00 起）
 * 每节 45 分钟，课间 5 分钟
 */
export const DEFAULT_PERIODS: Period[] = [
  { period: 1, start: '08:00', end: '08:45' },
  { period: 2, start: '08:50', end: '09:35' },
  { period: 3, start: '09:40', end: '10:25' },
  { period: 4, start: '10:30', end: '11:15' },
  { period: 5, start: '14:00', end: '14:45' },
  { period: 6, start: '14:50', end: '15:35' },
  { period: 7, start: '15:40', end: '16:25' },
  { period: 8, start: '16:30', end: '17:15' },
  { period: 9, start: '19:00', end: '19:45' },
  { period: 10, start: '19:50', end: '20:35' },
  { period: 11, start: '20:40', end: '21:25' },
  { period: 12, start: '21:30', end: '22:15' },
]

const STORAGE_KEY = 'nodelay.periods'

let cache: Period[] | null = null
const listeners = new Set<() => void>()

/** 校验并归一化存储内容，节次编号始终按顺序重排 */
function normalize(input: unknown): Period[] | null {
  if (!Array.isArray(input) || input.length === 0) return null
  const result: Period[] = []
  for (const item of input) {
    if (!item || typeof item !== 'object') return null
    const { start, end } = item as { start?: unknown; end?: unknown }
    if (typeof start !== 'string' || typeof end !== 'string') return null
    if (!/^\d{2}:\d{2}$/.test(start) || !/^\d{2}:\d{2}$/.test(end)) return null
    result.push({ period: result.length + 1, start, end })
  }
  return result
}

/** 当前生效的节次表 */
export function getPeriods(): Period[] {
  if (cache) return cache
  if (typeof window === 'undefined') return DEFAULT_PERIODS
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    cache = raw ? normalize(JSON.parse(raw)) ?? DEFAULT_PERIODS : DEFAULT_PERIODS
  } catch {
    cache = DEFAULT_PERIODS
  }
  return cache
}

export function setPeriods(list: Period[]): void {
  cache = list
  if (typeof window !== 'undefined') {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(list.map(({ start, end }) => ({ start, end }))),
    )
  }
  for (const listener of listeners) listener()
}

/** 恢复默认 12 节 */
export function resetPeriods(): void {
  cache = null
  if (typeof window !== 'undefined') localStorage.removeItem(STORAGE_KEY)
  for (const listener of listeners) listener()
}

function subscribe(callback: () => void): () => void {
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
  }
}

/** 组件内订阅节次配置 */
export function usePeriods(): Period[] {
  return useSyncExternalStore(subscribe, getPeriods, getPeriods)
}

/** 根据节次编号取时间段 */
export function getPeriod(period: number): Period | undefined {
  return getPeriods().find((p) => p.period === period)
}

/** 格式化显示：1-2节 → 08:00-09:35 */
export function formatPeriodRange(startPeriod: number, endPeriod: number): string {
  const periods = getPeriods()
  const s = periods.find((p) => p.period === startPeriod)
  const e = periods.find((p) => p.period === endPeriod)
  if (!s || !e) return `${startPeriod}-${endPeriod}节`
  return `${s.start}-${e.end}`
}

/** HH:mm 加分钟，溢出按当天封顶 */
export function addMinutes(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number)
  const total = Math.min(23 * 60 + 59, h * 60 + m + minutes)
  const hh = String(Math.floor(total / 60)).padStart(2, '0')
  const mm = String(total % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

// ========== 按参数生成节次时间 ==========

/** 生成节次时用的参数：课程时长、课间休息、午休时间段 */
export interface PeriodSettings {
  classMinutes: number
  breakMinutes: number
  lunchStart: string
  lunchEnd: string
}

export const DEFAULT_PERIOD_SETTINGS: PeriodSettings = {
  classMinutes: 45,
  breakMinutes: 5,
  lunchStart: '12:00',
  lunchEnd: '14:00',
}

const SETTINGS_KEY = 'nodelay.periodSettings'

/** 读取生成参数，内容不合法时回退默认值 */
export function getPeriodSettings(): PeriodSettings {
  if (typeof window === 'undefined') return DEFAULT_PERIOD_SETTINGS
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_PERIOD_SETTINGS
    const parsed = JSON.parse(raw) as Partial<PeriodSettings>
    const classMinutes = Number(parsed.classMinutes)
    const breakMinutes = Number(parsed.breakMinutes)
    return {
      classMinutes: classMinutes >= 5 && classMinutes <= 180 ? classMinutes : DEFAULT_PERIOD_SETTINGS.classMinutes,
      breakMinutes: breakMinutes >= 5 && breakMinutes <= 60 ? breakMinutes : DEFAULT_PERIOD_SETTINGS.breakMinutes,
      lunchStart: typeof parsed.lunchStart === 'string' ? parsed.lunchStart : DEFAULT_PERIOD_SETTINGS.lunchStart,
      lunchEnd: typeof parsed.lunchEnd === 'string' ? parsed.lunchEnd : DEFAULT_PERIOD_SETTINGS.lunchEnd,
    }
  } catch {
    return DEFAULT_PERIOD_SETTINGS
  }
}

export function setPeriodSettings(settings: PeriodSettings): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  }
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

function toHHMM(total: number): string {
  const clamped = Math.min(23 * 60 + 59, Math.max(0, total))
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0')
  const mm = String(clamped % 60).padStart(2, '0')
  return `${hh}:${mm}`
}

/**
 * 按参数生成 count 节：
 * 从 dayStart 开始排，课间留 breakMinutes，若某节会压到午休时间段则顺延到午休结束
 */
export function generatePeriods(
  count: number,
  settings: PeriodSettings,
  dayStart = '08:00',
): Period[] {
  const { classMinutes, breakMinutes, lunchStart, lunchEnd } = settings
  const lunchFrom = toMinutes(lunchStart)
  const lunchTo = toMinutes(lunchEnd)
  const hasLunch = lunchFrom < lunchTo
  const total = Math.max(1, Math.min(16, count))

  let cursor = toMinutes(dayStart)
  const list: Period[] = []
  for (let i = 0; i < total; i++) {
    if (hasLunch && cursor < lunchTo && cursor + classMinutes > lunchFrom) {
      cursor = lunchTo
    }
    const end = Math.min(cursor + classMinutes, 23 * 60 + 59)
    list.push({ period: i + 1, start: toHHMM(cursor), end: toHHMM(end) })
    cursor = end + breakMinutes
  }
  return list
}

/** 在末尾追加一节：接上一节结束后隔 breakMinutes 开始 */
export function appendPeriod(list: Period[], classMinutes = 45, breakMinutes = 5): Period[] {
  const last = list[list.length - 1]
  const start = last ? addMinutes(last.end, breakMinutes) : '08:00'
  const end = addMinutes(start, classMinutes)
  return [...list, { period: list.length + 1, start, end }]
}

/** 删除一节并重排编号 */
export function removePeriod(list: Period[], period: number): Period[] {
  return list
    .filter((p) => p.period !== period)
    .map((p, index) => ({ ...p, period: index + 1 }))
}
