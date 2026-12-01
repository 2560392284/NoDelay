import { useEffect, useId, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Plus, Trash2 } from 'lucide-react'
import { useCourses } from '@/db/repositories/queries'
import { db, type CourseSession } from '@/db/schema'
import { DEFAULT_PERIODS } from '@/lib/periods'

interface SessionEditorProps {
  open: boolean
  onClose: () => void
  /** 编辑模式：传入已有时段；不传则为新建模式 */
  editTarget?: CourseSession | null
  /** 新建模式下可选：预选归属课程 */
  presetCourseId?: number
  /** 新建模式下可选：带入课程默认地点 */
  presetLocation?: string
  /** 学期总周数，用于周次范围选择，默认 20 */
  totalWeeks?: number
  onSaved?: (session: CourseSession) => void
  onJumpCreateCourse?: () => void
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

export function SessionEditor({ open, onClose, editTarget, presetCourseId, presetLocation, totalWeeks = 20, onSaved, onJumpCreateCourse }: SessionEditorProps) {
  const courses = useCourses()
  const hasCourses = (courses?.length ?? 0) > 0
  const isEdit = !!editTarget

  const courseSelectId = useId()
  const startPeriodId = useId()
  const endPeriodId = useId()
  const startWeekId = useId()
  const endWeekId = useId()
  const locationId = useId()

  const [courseId, setCourseId] = useState<number | ''>('')
  const [dayOfWeek, setDayOfWeek] = useState(1)
  const [startPeriod, setStartPeriod] = useState(1)
  const [endPeriod, setEndPeriod] = useState(2)
  const [startWeek, setStartWeek] = useState(1)
  const [endWeek, setEndWeek] = useState(totalWeeks)
  const [location, setLocation] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // 打开时初始化
  useEffect(() => {
    if (!open) return
    if (editTarget) {
      setCourseId(editTarget.courseId)
      setDayOfWeek(editTarget.dayOfWeek)
      setStartPeriod(editTarget.startPeriod)
      setEndPeriod(editTarget.endPeriod)
      const weeks = editTarget.weeks
      setStartWeek(weeks && weeks.length > 0 ? weeks[0] : 1)
      setEndWeek(weeks && weeks.length > 0 ? weeks[weeks.length - 1] : totalWeeks)
      setLocation(editTarget.location ?? '')
    } else {
      setCourseId(presetCourseId ?? '')
      setDayOfWeek(1)
      setStartPeriod(1)
      setEndPeriod(2)
      setStartWeek(1)
      setEndWeek(totalWeeks)
      setLocation(presetLocation ?? '')
    }
  }, [open, editTarget, presetCourseId, presetLocation, totalWeeks])

  /** 周次范围 → 数组；覆盖整学期时存 undefined 表示每周 */
  function buildWeeks(): number[] | undefined {
    const from = Math.min(startWeek, endWeek)
    const to = Math.max(startWeek, endWeek)
    if (from <= 1 && to >= totalWeeks) return undefined
    return Array.from({ length: to - from + 1 }, (_, i) => from + i)
  }

  async function handleSave() {
    if (!courseId) return
    setSaving(true)
    const now = new Date().toISOString()
    const weeks = buildWeeks()
    try {
      if (isEdit && editTarget?.id != null) {
        await db.courseSessions.update(editTarget.id, {
          courseId: courseId as number,
          dayOfWeek,
          startPeriod: Math.min(startPeriod, endPeriod),
          endPeriod: Math.max(startPeriod, endPeriod),
          weeks,
          location: location.trim() || undefined,
          updatedAt: now,
        })
        const saved = await db.courseSessions.get(editTarget.id)
        onSaved?.(saved!)
      } else {
        const id = await db.courseSessions.add({
          courseId: courseId as number,
          dayOfWeek,
          startPeriod: Math.min(startPeriod, endPeriod),
          endPeriod: Math.max(startPeriod, endPeriod),
          weeks,
          location: location.trim() || undefined,
          createdAt: now,
          updatedAt: now,
        })
        const saved = await db.courseSessions.get(id)
        onSaved?.(saved!)
      }
    } finally {
      setSaving(false)
      onClose()
    }
  }

  async function handleDelete() {
    if (!isEdit || editTarget?.id == null) return
    await db.courseSessions.delete(editTarget.id)
    setConfirmOpen(false)
    onClose()
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={isEdit ? '编辑时段' : '添加上课时段'}
        footer={hasCourses ? (
          <div className="flex gap-2">
            {isEdit ? (
              <Button
                onClick={() => setConfirmOpen(true)}
                variant="danger"
                className="flex-shrink-0"
                aria-label="删除时段"
              >
                <Trash2 size={18} aria-hidden="true" />
              </Button>
            ) : null}
            <Button
              onClick={handleSave}
              disabled={!courseId || saving}
              className="flex-1"
            >
              {saving ? '保存中…' : (isEdit ? '保存修改' : '保存时段')}
            </Button>
          </div>
        ) : undefined}
      >
        <div className="space-y-4">
          {/* 无课程引导 */}
          {!hasCourses && (
            <div className="rounded-card bg-[var(--surface-2)] p-4 text-center space-y-3">
              <div className="text-[14px] text-[var(--text-muted)]">还没有任何课程</div>
              <div className="text-[13px] text-[var(--text-faint)]">先创建一门课程，再添加上课时段</div>
              <Button onClick={onJumpCreateCourse} className="w-full" variant="secondary">
                <Plus size={16} aria-hidden="true" /> 去新建课程
              </Button>
            </div>
          )}

          {/* 选择课程 */}
          {hasCourses && (
            <div>
              <label htmlFor={courseSelectId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
                归属课程
              </label>
              <div className="flex gap-2">
                <select
                  id={courseSelectId}
                  name="courseId"
                  value={courseId}
                  onChange={(e) => {
                    const next = e.target.value ? Number(e.target.value) : ''
                    setCourseId(next)
                    // 换课程时若地点为空，带入该课程的默认地点
                    if (next && !location.trim()) {
                      const picked = courses?.find((c) => c.id === next)
                      if (picked?.location) setLocation(picked.location)
                    }
                  }}
                  disabled={isEdit}
                  className={[
                    'flex-1 h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] appearance-none',
                    isEdit ? 'opacity-60' : '',
                  ].join(' ')}
                >
                  <option value="">-- 选择课程 --</option>
                  {courses?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                {!isEdit && (
                  <button
                    type="button"
                    onClick={onJumpCreateCourse}
                    className="h-11 w-11 rounded-btn bg-[var(--surface-2)] text-[var(--accent)] font-medium hover:opacity-90 flex items-center justify-center flex-shrink-0"
                    aria-label="新建课程"
                  >
                    <Plus size={16} aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 星期 */}
          {hasCourses && (
            <div>
              <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
                星期
              </span>
              <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="星期">
                {WEEKDAYS.map((w) => (
                  <button
                    key={w.v}
                    type="button"
                    onClick={() => setDayOfWeek(w.v)}
                    aria-pressed={dayOfWeek === w.v}
                    aria-label={w.label}
                    className={[
                      'h-9 rounded-btn text-[13px] transition-colors',
                      dayOfWeek === w.v
                        ? 'bg-[var(--accent)] text-[var(--surface)]'
                        : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
                    ].join(' ')}
                  >
                    <span aria-hidden="true">{w.label.slice(-1)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* 周次范围 */}
          {hasCourses && (
            <div>
              <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
                周次
              </span>
              <div className="flex items-center gap-2">
                <label htmlFor={startWeekId} className="sr-only">起始周</label>
                <select
                  id={startWeekId}
                  name="startWeek"
                  value={startWeek}
                  onChange={(e) => setStartWeek(Number(e.target.value))}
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
                  value={endWeek}
                  onChange={(e) => setEndWeek(Number(e.target.value))}
                  className="flex-1 h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
                >
                  {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
                    <option key={w} value={w}>第 {w} 周</option>
                  ))}
                </select>
              </div>
              <p className="text-[12px] text-[var(--text-faint)] mt-1">
                {Math.min(startWeek, endWeek) === 1 && Math.max(startWeek, endWeek) === totalWeeks
                  ? '默认全学期每周都上'
                  : `仅第 ${Math.min(startWeek, endWeek)}–${Math.max(startWeek, endWeek)} 周显示`}
              </p>
            </div>
          )}

          {/* 节次 */}
          {hasCourses && (
            <div>
              <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
                节次
              </span>
              <div className="flex items-center gap-2">
                <label htmlFor={startPeriodId} className="sr-only">开始节次</label>
                <select
                  id={startPeriodId}
                  name="startPeriod"
                  value={startPeriod}
                  onChange={(e) => setStartPeriod(Number(e.target.value))}
                  className="flex-1 h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
                >
                  {DEFAULT_PERIODS.map((p) => (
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
                  value={endPeriod}
                  onChange={(e) => setEndPeriod(Number(e.target.value))}
                  className="flex-1 h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
                >
                  {DEFAULT_PERIODS.map((p) => (
                    <option key={p.period} value={p.period}>
                      第{p.period}节 {p.end}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* 地点 */}
          {hasCourses && (
            <div>
              <label htmlFor={locationId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
                教室（可选）
              </label>
              <input
                id={locationId}
                name="location"
                autoComplete="off"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="如：教A-301…"
                className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
              />
            </div>
          )}
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        title="删除这条上课时段？"
        description="删除后该时段会从课表中移除，此操作无法撤销。"
        confirmLabel="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
