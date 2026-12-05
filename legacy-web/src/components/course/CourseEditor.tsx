import { useEffect, useId, useRef, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { AlertCircle, Copy, Plus, Trash2 } from 'lucide-react'
import { COURSE_COLOR_KEYS, COURSE_COLORS, COURSE_COLOR_LABELS } from '@/lib/colors'
import { db } from '@/db/schema'
import type { Course, CourseSession } from '@/db/schema'
import { usePlatform } from '@/hooks/usePlatform'
import { SessionFields, buildWeeks } from './SessionFields'
import type { SessionFieldsValue } from './SessionFields'

interface CourseEditorProps {
  open: boolean
  onClose: () => void
  semesterId: number | undefined
  /** 编辑模式：传入已有课程；不传则为新建模式 */
  editTarget?: Course | null
  /** 学期总周数，用于时间段里的周次范围 */
  totalWeeks?: number
  /** 新建模式：从课表空白格点进来时，用该格的时间预填第一个时间段 */
  preset?: { dayOfWeek: number; startPeriod: number; endPeriod?: number }
  onSaved?: (course: Course) => void
}

function defaultSegment(totalWeeks: number): SessionFieldsValue {
  return {
    days: [1],
    startPeriod: 1,
    endPeriod: 2,
    startWeek: 1,
    endWeek: totalWeeks,
    teacher: '',
    location: '',
  }
}

/** 已有课段合并成时间段：星期、节次、周次、教师、地点都相同的课段视为同一段 */
function sessionsToSegments(
  sessions: CourseSession[],
  totalWeeks: number,
  fallbackTeacher?: string,
  fallbackLocation?: string,
): SessionFieldsValue[] {
  const map = new Map<string, SessionFieldsValue>()
  for (const s of sessions) {
    const weeks = s.weeks ?? []
    const startWeek = weeks.length > 0 ? weeks[0] : 1
    const endWeek = weeks.length > 0 ? weeks[weeks.length - 1] : totalWeeks
    // 旧数据的教师和地点存在课程上，回退过去避免编辑时丢失
    const teacher = s.teacher ?? fallbackTeacher ?? ''
    const location = s.location ?? fallbackLocation ?? ''
    const key = `${s.startPeriod}|${s.endPeriod}|${startWeek}|${endWeek}|${teacher}|${location}`
    const existing = map.get(key)
    if (existing) {
      if (!existing.days.includes(s.dayOfWeek)) existing.days.push(s.dayOfWeek)
    } else {
      map.set(key, {
        days: [s.dayOfWeek],
        startPeriod: s.startPeriod,
        endPeriod: s.endPeriod,
        startWeek,
        endWeek,
        teacher,
        location,
      })
    }
  }
  const list = [...map.values()]
  for (const segment of list) segment.days.sort((a, b) => a - b)
  return list
}

export function CourseEditor({ open, onClose, semesterId, editTarget, totalWeeks = 20, preset, onSaved }: CourseEditorProps) {
  const platform = usePlatform()
  const isEdit = !!editTarget
  const nameId = useId()

  const [name, setName] = useState('')
  const [color, setColor] = useState<string>(COURSE_COLOR_KEYS[0])
  const [segments, setSegments] = useState<SessionFieldsValue[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // 拆成原始值作为依赖，避免父组件每次渲染都生成新对象导致重复初始化
  const presetDay = preset?.dayOfWeek
  const presetStart = preset?.startPeriod
  const presetEnd = preset?.endPeriod

  const initializedRef = useRef<number | null>(null)
  // 编辑模式下时间段是异步读取的，读取期间禁用保存，避免把空数组当成「没有时间段」
  const [loadingSegments, setLoadingSegments] = useState(false)

  useEffect(() => {
    if (!open) {
      initializedRef.current = null
      return
    }
    setError(null)

    if (!editTarget) {
      if (initializedRef.current === -1) return
      initializedRef.current = -1
      setName('')
      setColor(COURSE_COLOR_KEYS[0])
      if (presetDay != null && presetStart != null) {
        setSegments([{
          days: [presetDay],
          startPeriod: presetStart,
          endPeriod: presetEnd ?? presetStart,
          startWeek: 1,
          endWeek: totalWeeks,
          teacher: '',
          location: '',
        }])
      } else {
        setSegments([defaultSegment(totalWeeks)])
      }
      setLoadingSegments(false)
      return
    }

    const courseId = editTarget.id
    if (courseId == null || initializedRef.current === courseId) return
    initializedRef.current = courseId
    setName(editTarget.name)
    setColor(editTarget.color)
    setSegments([])
    setLoadingSegments(true)

    // 直接查一次，避免响应式查询在依赖切换时把上一门课的时段当成自己的
    let cancelled = false
    db.courseSessions
      .where('courseId')
      .equals(courseId)
      .toArray()
      .then((list) => {
        if (cancelled) return
        setSegments(sessionsToSegments(list, totalWeeks, editTarget.teacher, editTarget.location))
        setLoadingSegments(false)
      })
      .catch(() => {
        if (cancelled) return
        setSegments([])
        setLoadingSegments(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, editTarget, totalWeeks, presetDay, presetStart, presetEnd])

  function updateSegment(index: number, patch: Partial<SessionFieldsValue>) {
    setSegments((prev) => prev.map((seg, i) => (i === index ? { ...seg, ...patch } : seg)))
  }

  function addSegment() {
    setSegments((prev) => [...prev, defaultSegment(totalWeeks)])
  }

  function duplicateSegment(index: number) {
    setSegments((prev) => {
      const target = prev[index]
      if (!target) return prev
      return [...prev.slice(0, index + 1), { ...target, days: [...target.days] }, ...prev.slice(index + 1)]
    })
  }

  function removeSegment(index: number) {
    setSegments((prev) => prev.filter((_, i) => i !== index))
  }

  function buildSessions(courseId: number, now: string): CourseSession[] {
    const result: CourseSession[] = []
    for (const segment of segments) {
      const startPeriod = Math.min(segment.startPeriod, segment.endPeriod)
      const endPeriod = Math.max(segment.startPeriod, segment.endPeriod)
      const weeks = buildWeeks(segment.startWeek, segment.endWeek, totalWeeks)
      for (const day of segment.days) {
        result.push({
          courseId,
          dayOfWeek: day,
          startPeriod,
          endPeriod,
          weeks,
          teacher: segment.teacher.trim() || undefined,
          location: segment.location.trim() || undefined,
          createdAt: now,
          updatedAt: now,
        })
      }
    }
    return result
  }

  async function handleSave() {
    if (!name.trim() || !semesterId || loadingSegments) return
    setSaving(true)
    setError(null)
    const now = new Date().toISOString()
    try {
      if (isEdit && editTarget?.id != null) {
        const courseId = editTarget.id
        await db.transaction('rw', [db.courses, db.courseSessions], async () => {
          await db.courses.update(courseId, {
            name: name.trim(),
            color,
            updatedAt: now,
          })
          // 时间段以表单为准，整体替换
          await db.courseSessions.where('courseId').equals(courseId).delete()
          const list = buildSessions(courseId, now)
          if (list.length > 0) await db.courseSessions.bulkAdd(list)
        })
        const saved = await db.courses.get(courseId)
        onSaved?.(saved!)
      } else {
        const courseId = await db.transaction('rw', [db.courses, db.courseSessions], async () => {
          const id = await db.courses.add({
            semesterId,
            name: name.trim(),
            color,
            weekMode: 'everyWeek',
            createdAt: now,
            updatedAt: now,
          })
          const list = buildSessions(id, now)
          if (list.length > 0) await db.courseSessions.bulkAdd(list)
          return id
        })
        const saved = await db.courses.get(courseId)
        onSaved?.(saved!)
      }
      onClose()
    } catch {
      setError('保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit || editTarget?.id == null) return
    // 先删子表时段，再删主表课程（Dexie 无外键约束，需手动）
    await db.courseSessions.where('courseId').equals(editTarget.id).delete()
    await db.courses.delete(editTarget.id)
    setConfirmOpen(false)
    onClose()
  }

  const saveLabel = isEdit
    ? '保存修改'
    : segments.length > 0
      ? '保存并加入课表'
      : '保存课程'

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={isEdit ? '编辑课程' : '添加课程'}
        footer={
          <div className="flex gap-2">
            {isEdit ? (
              <Button
                onClick={() => setConfirmOpen(true)}
                variant="danger"
                className="flex-shrink-0"
                aria-label="删除课程"
              >
                <Trash2 size={18} aria-hidden="true" />
              </Button>
            ) : null}
            <Button
              onClick={handleSave}
              disabled={!name.trim() || !semesterId || saving || loadingSegments}
              className="flex-1"
            >
              {saving ? '保存中…' : saveLabel}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-card border border-[var(--danger)] px-3 py-2 text-[13px] text-[var(--danger)]"
            >
              <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* 课程名 */}
          <div>
            <label htmlFor={nameId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              课程名称
            </label>
            <input
              id={nameId}
              name="courseName"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="如：高等数学…"
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
              autoFocus={platform === 'desktop'}
            />
          </div>

          {/* 教师与地点在每个时间段里填写 */}

          {/* 颜色 */}
          <div>
            <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
              课程颜色
            </span>
            <div className="flex gap-2 flex-wrap" role="group" aria-label="课程颜色">
              {COURSE_COLOR_KEYS.map((key) => {
                const c = COURSE_COLORS[key]
                const selected = color === key
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setColor(key)}
                    aria-pressed={selected}
                    aria-label={COURSE_COLOR_LABELS[key] ?? key}
                    className={[
                      'w-8 h-8 rounded-btn transition-[transform,box-shadow]',
                      selected ? 'ring-2 ring-offset-2 ring-[var(--accent)] scale-110' : 'hover:scale-105',
                    ].join(' ')}
                    style={{ backgroundColor: c }}
                  />
                )
              })}
            </div>
          </div>

          {/* 时间段：可多段，每段可多选星期 */}
          <div className="rounded-card border border-[var(--border)] overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-3 py-3 bg-[var(--surface-2)]">
              <div>
                <div className="text-[14px] font-medium text-[var(--text)]">上课时间</div>
                <div className="text-[12px] text-[var(--text-muted)] mt-0.5">
                  {loadingSegments
                    ? '正在读取已有时间段…'
                    : segments.length === 0
                      ? '未设定时间段，保存后只创建课程'
                      : `共 ${segments.length} 个时间段`}
                </div>
              </div>
              <Button size="sm" variant="secondary" onClick={addSegment} className="gap-1 shrink-0">
                <Plus size={14} aria-hidden="true" />
                添加
              </Button>
            </div>

            {segments.map((segment, index) => (
              <div key={index} className="p-3 border-t border-[var(--border)]">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[13px] font-medium text-[var(--text-muted)]">
                    时间段 {index + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => duplicateSegment(index)}
                      aria-label={`复制时间段 ${index + 1}`}
                      title="复制时间段"
                      className="w-9 h-9 rounded-btn flex items-center justify-center text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
                    >
                      <Copy size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSegment(index)}
                      aria-label={`删除时间段 ${index + 1}`}
                      title="删除时间段"
                      className="w-9 h-9 rounded-btn flex items-center justify-center text-[var(--text-faint)] hover:text-[var(--danger)] hover:bg-[var(--surface-2)] transition-colors"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <SessionFields
                  value={segment}
                  onChange={(patch) => updateSegment(index, patch)}
                  totalWeeks={totalWeeks}
                />
              </div>
            ))}
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        title={`删除课程「${editTarget?.name ?? ''}」？`}
        description="该课程下的所有上课时段也会一并删除，此操作无法撤销。"
        confirmLabel="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
