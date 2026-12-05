import { useId } from 'react'
import { usePeriods } from '@/lib/periods'

export interface SessionFieldsValue {
  /** 星期，1=周一 ... 7=周日，可多选，至少一天 */
  days: number[]
  startPeriod: number
  endPeriod: number
  startWeek: number
  endWeek: number
  /** 教师跟着时段走，同一门课不同时段可以不同 */
  teacher: string
  /** 地点跟着时段走 */
  location: string
}

export interface SessionFieldsProps {
  value: SessionFieldsValue
  onChange: (patch: Partial<SessionFieldsValue>) => void
  /** 学期总周数，用于周次范围选择 */
  totalWeeks: number
}

const WEEKDAYS = [
  { v: 1, label: '周一' },
  { v: 2, label: '周二' },
  { v: 3, label: '周三' },
  { v: 4, label: '周四' },
  { v: 5, label: '周五' },
  { v: 6, label: '周六' },
  { v: 7, label: '周日' },
]

/** 周次范围 → 数组；覆盖整学期时返回 undefined 表示每周都上 */
export function buildWeeks(startWeek: number, endWeek: number, totalWeeks: number): number[] | undefined {
  const from = Math.min(startWeek, endWeek)
  const to = Math.max(startWeek, endWeek)
  if (from <= 1 && to >= totalWeeks) return undefined
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

/**
 * 一段上课时间的表单字段：星期（可多选）、节次、周次
 * 地点归属课程，这里不再单独填写
 */
export function SessionFields({ value, onChange, totalWeeks }: SessionFieldsProps) {
  const periods = usePeriods()
  const startWeekId = useId()
  const endWeekId = useId()
  const startPeriodId = useId()
  const endPeriodId = useId()
  const teacherId = useId()
  const locationId = useId()

  const weekFrom = Math.min(value.startWeek, value.endWeek)
  const weekTo = Math.max(value.startWeek, value.endWeek)

  function toggleDay(day: number) {
    const has = value.days.includes(day)
    // 至少保留一天，避免出现没有任何上课日的时段
    if (has && value.days.length === 1) return
    const next = has
      ? value.days.filter((d) => d !== day)
      : [...value.days, day].sort((a, b) => a - b)
    onChange({ days: next })
  }

  return (
    <div className="space-y-4">
      {/* 星期：可多选 */}
      <div>
        <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
          星期（可多选）
        </span>
        <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="星期">
          {WEEKDAYS.map((w) => {
            const active = value.days.includes(w.v)
            return (
              <button
                key={w.v}
                type="button"
                onClick={() => toggleDay(w.v)}
                aria-pressed={active}
                aria-label={w.label}
                className={[
                  'h-9 rounded-btn text-[13px] transition-colors',
                  active
                    ? 'bg-[var(--accent)] text-[var(--surface)]'
                    : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
                ].join(' ')}
              >
                <span aria-hidden="true">{w.label.slice(-1)}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* 节次 */}
      <div>
        <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
          节次
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor={startPeriodId} className="sr-only">开始节次</label>
          <select
            id={startPeriodId}
            name="startPeriod"
            value={value.startPeriod}
            onChange={(e) => onChange({ startPeriod: Number(e.target.value) })}
            className="flex-1 h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
          >
            {periods.map((p) => (
              <option key={p.period} value={p.period}>
                第{p.period}节 {p.start}
              </option>
            ))}
          </select>
          <span className="text-[var(--text-muted)]">至</span>
          <label htmlFor={endPeriodId} className="sr-only">结束节次</label>
          <select
            id={endPeriodId}
            name="endPeriod"
            value={value.endPeriod}
            onChange={(e) => onChange({ endPeriod: Number(e.target.value) })}
            className="flex-1 h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
          >
            {periods.map((p) => (
              <option key={p.period} value={p.period}>
                第{p.period}节 {p.end}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 周次范围 */}
      <div>
        <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
          周次
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor={startWeekId} className="sr-only">起始周</label>
          <select
            id={startWeekId}
            name="startWeek"
            value={value.startWeek}
            onChange={(e) => onChange({ startWeek: Number(e.target.value) })}
            className="flex-1 h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
          >
            {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>第 {w} 周</option>
            ))}
          </select>
          <span className="text-[var(--text-muted)]">至</span>
          <label htmlFor={endWeekId} className="sr-only">结束周</label>
          <select
            id={endWeekId}
            name="endWeek"
            value={value.endWeek}
            onChange={(e) => onChange({ endWeek: Number(e.target.value) })}
            className="flex-1 h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
          >
            {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>第 {w} 周</option>
            ))}
          </select>
        </div>
        <p className="text-[12px] text-[var(--text-faint)] mt-1">
          {weekFrom === 1 && weekTo === totalWeeks
            ? '默认全学期每周都上'
            : `仅第 ${weekFrom}–${weekTo} 周显示`}
        </p>
      </div>

      {/* 教师与地点：都跟着当前时段走 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor={teacherId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            教师（可选）
          </label>
          <input
            id={teacherId}
            name="sessionTeacher"
            autoComplete="off"
            value={value.teacher}
            onChange={(e) => onChange({ teacher: e.target.value })}
            placeholder="如：王老师…"
            className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
          />
        </div>
        <div>
          <label htmlFor={locationId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            教室（可选）
          </label>
          <input
            id={locationId}
            name="sessionLocation"
            autoComplete="off"
            value={value.location}
            onChange={(e) => onChange({ location: e.target.value })}
            placeholder="如：教A-301…"
            className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
          />
        </div>
      </div>
    </div>
  )
}
