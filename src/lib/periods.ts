/**
 * 节次 ↔ 时间映射
 * MVP 硬编码默认值，后续 Settings 里可配
 */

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

/** 根据节次编号取时间段 */
export function getPeriod(period: number): Period | undefined {
  return DEFAULT_PERIODS.find((p) => p.period === period)
}

/** 格式化显示：1-2节 → 08:00-09:35 */
export function formatPeriodRange(startPeriod: number, endPeriod: number): string {
  const s = getPeriod(startPeriod)
  const e = getPeriod(endPeriod)
  if (!s || !e) return `${startPeriod}-${endPeriod}节`
  return `${s.start}-${e.end}`
}
