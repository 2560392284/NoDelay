import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, Minus, Plus, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { db, type Semester } from '@/db/schema'
import {
  appendPeriod,
  generatePeriods,
  getPeriodSettings,
  getPeriods,
  setPeriodSettings,
  setPeriods,
} from '@/lib/periods'
import type { Period } from '@/lib/periods'
import { addDays, formatDate, getMondayOf, getWeekNumber, parseDate } from '@/lib/date'
import { useAppStore } from '@/stores/useAppStore'

interface TimetableSettingsProps {
  open: boolean
  onClose: () => void
  semester: Semester
}

/** 两个日期之间按整周计算的总周数 */
function countWeeks(start: string, end: string): number {
  const days = Math.round((parseDate(end).getTime() - parseDate(start).getTime()) / 86400000) + 1
  return Math.max(1, Math.round(days / 7))
}

/**
 * 编辑课表弹窗：课表名称、开学/期末日期、当前周数、周末开关、节次时间生成
 * 从「编辑课表」按钮下方弹出，保存后写回数据库与本地配置
 */
export function TimetableSettings({ open, onClose, semester }: TimetableSettingsProps) {
  const showWeekend = useAppStore((s) => s.showWeekend)
  const setShowWeekend = useAppStore((s) => s.setShowWeekend)

  const nameId = useId()
  const startId = useId()
  const endId = useId()
  const panelRef = useRef<HTMLDivElement>(null)

  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [week, setWeek] = useState(1)
  const [weekend, setWeekend] = useState(showWeekend)
  const [classMinutes, setClassMinutes] = useState(45)
  const [breakMinutes, setBreakMinutes] = useState(5)
  const [lunchStart, setLunchStart] = useState('12:00')
  const [lunchEnd, setLunchEnd] = useState('14:00')
  const [draftPeriods, setDraftPeriods] = useState<Period[]>([])
  const [expanded, setExpanded] = useState(false)
  const [saving, setSaving] = useState(false)

  // 打开时用当前数据填充表单
  useEffect(() => {
    if (!open) return
    const settings = getPeriodSettings()
    setName(semester.name)
    setStart(semester.startDate)
    setEnd(addDays(semester.startDate, semester.totalWeeks * 7 - 1))
    setWeek(Math.max(1, getWeekNumber(semester.startDate)))
    setWeekend(showWeekend)
    setClassMinutes(settings.classMinutes)
    setBreakMinutes(settings.breakMinutes)
    setLunchStart(settings.lunchStart)
    setLunchEnd(settings.lunchEnd)
    setDraftPeriods(getPeriods().map((p) => ({ ...p })))
    setExpanded(false)
    setSaving(false)
  }, [open, semester, showWeekend])

  // 点击面板外部或按 Esc 关闭；点在触发按钮上时交给按钮自己切换，避免刚关又开
  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: MouseEvent) {
      const target = event.target as HTMLElement
      if (target.closest('[data-edit-timetable-trigger]')) return
      if (panelRef.current?.contains(target)) return
      onClose()
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open, onClose])

  const weekCount = useMemo(() => countWeeks(start || semester.startDate, end || semester.startDate), [start, end, semester.startDate])

  if (!open) return null

  /** 开学日期按周一自动对齐；若晚于期末则把期末拉齐到一周后 */
  function handleStartChange(value: string) {
    if (!value) return
    const monday = formatDate(getMondayOf(parseDate(value)))
    setStart(monday)
    setWeek(Math.max(1, getWeekNumber(monday)))
    if (parseDate(end).getTime() < parseDate(monday).getTime() + 6 * 86400000) {
      setEnd(addDays(monday, 6))
    }
  }

  /** 期末日期按周日自动对齐 */
  function handleEndChange(value: string) {
    if (!value) return
    const sunday = addDays(formatDate(getMondayOf(parseDate(value))), 6)
    if (parseDate(sunday).getTime() < parseDate(start).getTime() + 6 * 86400000) {
      setEnd(addDays(start, 6))
    } else {
      setEnd(sunday)
    }
  }

  /** 调整当前周数：日期整体平移，保持周次对应关系 */
  function handleWeekChange(next: number) {
    const delta = next - week
    if (delta === 0) return
    const shift = -delta * 7
    setStart(addDays(start, shift))
    setEnd(addDays(end, shift))
    setWeek(next)
  }

  /** 调整每天节数：增加时按当前参数追加，减少时截断尾部 */
  function handlePeriodCount(next: number) {
    setDraftPeriods((prev) => {
      if (next === prev.length) return prev
      if (next < prev.length) return prev.slice(0, next)
      let list = prev
      while (list.length < next) list = appendPeriod(list, classMinutes, breakMinutes)
      return list
    })
  }

  function updatePeriodTime(period: number, patch: Partial<Period>) {
    setDraftPeriods((prev) => prev.map((p) => (p.period === period ? { ...p, ...patch } : p)))
  }

  function handleGenerate() {
    setDraftPeriods(generatePeriods(draftPeriods.length || 1, {
      classMinutes,
      breakMinutes,
      lunchStart,
      lunchEnd,
    }, draftPeriods[0]?.start ?? '08:00'))
  }

  async function handleSave() {
    if (!semester.id || !name.trim() || saving) return
    setSaving(true)
    try {
      await db.semesters.update(semester.id, {
        name: name.trim(),
        startDate: start,
        totalWeeks: weekCount,
        updatedAt: new Date().toISOString(),
      })
      setPeriods(draftPeriods)
      setPeriodSettings({ classMinutes, breakMinutes, lunchStart, lunchEnd })
      setShowWeekend(weekend)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="编辑课表"
      className="absolute right-0 top-full mt-2 z-30 w-[336px] max-w-[calc(100vw-2rem)] max-h-[calc(100dvh-120px)] rounded-card border border-[var(--border)] bg-surface shadow-[var(--shadow-float)] flex flex-col text-left"
    >
      <div className="flex items-center justify-between px-4 pt-4 pb-2 shrink-0">
        <h2 className="text-[15px] font-semibold text-[var(--text)]">编辑课表</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="w-8 h-8 -mr-2 rounded-btn flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 pb-4 space-y-4">
        {/* 名称 */}
        <div>
          <label htmlFor={nameId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            课表名称
          </label>
          <input
            id={nameId}
            name="semesterName"
            value={name}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
            placeholder="如：2026 年春季学期"
            className="w-full h-10 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[14px]"
          />
        </div>

        {/* 日期 */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor={startId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              开学时间
            </label>
            <input
              id={startId}
              name="semesterStart"
              type="date"
              value={start}
              onChange={(e) => handleStartChange(e.target.value)}
              className="w-full h-10 px-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
            />
          </div>
          <div>
            <label htmlFor={endId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              期末时间
            </label>
            <input
              id={endId}
              name="semesterEnd"
              type="date"
              value={end}
              onChange={(e) => handleEndChange(e.target.value)}
              className="w-full h-10 px-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
            />
          </div>
        </div>
        <p className="text-[11px] text-[var(--text-faint)] -mt-2">
          按整周计算，自动对齐到周一 / 周日，共 {weekCount} 周
        </p>

        {/* 当前周数 */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] text-[var(--text)]">当前是第几周</div>
            <div className="text-[11px] text-[var(--text-faint)] mt-0.5">不对就改，日期会同步平移</div>
          </div>
          <Stepper
            value={week}
            min={1}
            max={weekCount}
            unit="周"
            onChange={handleWeekChange}
          />
        </div>

        {/* 周末 */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[13px] text-[var(--text)]">周末有课</div>
            <div className="text-[11px] text-[var(--text-faint)] mt-0.5">关闭后只显示周一到周五</div>
          </div>
          <Switch checked={weekend} onChange={setWeekend} label="周末有课" />
        </div>

        {/* 时间设置 */}
        <div className="border-t border-[var(--border)] pt-3">
          <div className="text-[13px] font-semibold text-[var(--text)] mb-2.5">时间设置</div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-[var(--text-muted)]">课程时长</span>
              <Stepper value={classMinutes} min={5} max={180} step={5} unit="分钟" onChange={setClassMinutes} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-[var(--text-muted)]">课间休息</span>
              <Stepper value={breakMinutes} min={5} max={60} step={5} unit="分钟" onChange={setBreakMinutes} />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-[var(--text-muted)]">午休时间</span>
              <div className="flex items-center gap-1">
                <input
                  type="time"
                  aria-label="午休开始时间"
                  value={lunchStart}
                  onChange={(e) => { if (e.target.value) setLunchStart(e.target.value) }}
                  className="w-[92px] h-8 px-1.5 rounded-btn bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
                />
                <span className="text-[11px] text-[var(--text-faint)]">至</span>
                <input
                  type="time"
                  aria-label="午休结束时间"
                  value={lunchEnd}
                  onChange={(e) => { if (e.target.value) setLunchEnd(e.target.value) }}
                  className="w-[92px] h-8 px-1.5 rounded-btn bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[13px] text-[var(--text-muted)]">每天节数</span>
              <Stepper value={draftPeriods.length} min={1} max={16} unit="节" onChange={handlePeriodCount} />
            </div>
          </div>

          <Button variant="secondary" size="sm" onClick={handleGenerate} className="w-full mt-3">
            按以上参数生成节次时间
          </Button>

          {/* 节次时间：默认收起，展开可逐节微调 */}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="w-full flex items-center justify-between mt-3 py-1 text-[13px] text-[var(--text)]"
          >
            <span>课程时间（节次）</span>
            <span className="flex items-center gap-1 text-[12px] text-[var(--text-muted)]">
              {draftPeriods.length} 节
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={expanded ? 'rotate-180 transition-transform' : 'transition-transform'}
              />
            </span>
          </button>
          {expanded && (
            <div className="mt-1.5 space-y-1.5 max-h-[168px] overflow-y-auto pr-1">
              {draftPeriods.map((p) => (
                <div key={p.period} className="flex items-center gap-1.5">
                  <span className="w-10 shrink-0 text-[12px] text-[var(--text-muted)] tabular-nums">
                    第{p.period}节
                  </span>
                  <input
                    type="time"
                    aria-label={`第 ${p.period} 节开始时间`}
                    value={p.start}
                    onChange={(e) => { if (e.target.value) updatePeriodTime(p.period, { start: e.target.value }) }}
                    className="flex-1 min-w-0 h-8 px-1.5 rounded-btn bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
                  />
                  <span className="text-[11px] text-[var(--text-faint)]">-</span>
                  <input
                    type="time"
                    aria-label={`第 ${p.period} 节结束时间`}
                    value={p.end}
                    onChange={(e) => { if (e.target.value) updatePeriodTime(p.period, { end: e.target.value }) }}
                    className="flex-1 min-w-0 h-8 px-1.5 rounded-btn bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
                  />
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-[var(--text-faint)] mt-2">
            节次时间全站共用，保存后会同步到「设置 → 节次时间」
          </p>
        </div>
      </div>

      <div className="shrink-0 border-t border-[var(--border)] px-4 py-3 flex gap-2">
        <Button variant="secondary" onClick={onClose} className="flex-shrink-0">取消</Button>
        <Button onClick={handleSave} disabled={!name.trim() || saving} className="flex-1">
          {saving ? '保存中…' : '保存'}
        </Button>
      </div>
    </div>
  )
}

// ========== 小组件 ==========

function Stepper({ value, min, max, step = 1, unit, onChange }: {
  value: number
  min: number
  max: number
  step?: number
  unit: string
  onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        aria-label={`减少${unit}`}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        className="w-7 h-7 rounded-btn bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-30 transition-colors"
      >
        <Minus size={13} aria-hidden="true" />
      </button>
      <span className="w-[68px] text-center text-[13px] text-[var(--text)] tabular-nums">
        {value} {unit}
      </span>
      <button
        type="button"
        aria-label={`增加${unit}`}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        className="w-7 h-7 rounded-btn bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-30 transition-colors"
      >
        <Plus size={13} aria-hidden="true" />
      </button>
    </div>
  )
}

function Switch({ checked, onChange, label }: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={[
        'relative w-11 h-6 rounded-full shrink-0 transition-colors',
        checked ? 'bg-[var(--accent)]' : 'bg-[var(--surface-2)] border border-[var(--border)]',
      ].join(' ')}
    >
      <span
        className={[
          'absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform',
          checked ? 'translate-x-[22px]' : 'translate-x-0.5',
        ].join(' ')}
        aria-hidden="true"
      />
    </button>
  )
}
