import { useEffect, useId, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { Trash2 } from 'lucide-react'
import { COURSE_COLOR_KEYS, COURSE_COLORS, COURSE_COLOR_LABELS } from '@/lib/colors'
import { db, type Course } from '@/db/schema'
import { usePlatform } from '@/hooks/usePlatform'

interface CourseEditorProps {
  open: boolean
  onClose: () => void
  semesterId: number | undefined
  /** 编辑模式：传入已有课程；不传则为新建模式 */
  editTarget?: Course | null
  onSaved?: (course: Course) => void
}

export function CourseEditor({ open, onClose, semesterId, editTarget, onSaved }: CourseEditorProps) {
  const platform = usePlatform()
  const isEdit = !!editTarget
  const nameId = useId()
  const teacherId = useId()
  const locationId = useId()

  const [name, setName] = useState('')
  const [teacher, setTeacher] = useState('')
  const [location, setLocation] = useState('')
  const [color, setColor] = useState<string>(COURSE_COLOR_KEYS[0])
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // 打开时初始化：编辑模式填充数据，新建模式重置
  useEffect(() => {
    if (!open) return
    if (editTarget) {
      setName(editTarget.name)
      setTeacher(editTarget.teacher ?? '')
      setLocation(editTarget.location ?? '')
      setColor(editTarget.color)
    } else {
      setName('')
      setTeacher('')
      setLocation('')
      setColor(COURSE_COLOR_KEYS[0])
    }
  }, [open, editTarget])

  async function handleSave() {
    if (!name.trim() || !semesterId) return
    setSaving(true)
    const now = new Date().toISOString()
    try {
      if (isEdit && editTarget?.id != null) {
        await db.courses.update(editTarget.id, {
          name: name.trim(),
          teacher: teacher.trim() || undefined,
          location: location.trim() || undefined,
          color,
          updatedAt: now,
        })
        const saved = await db.courses.get(editTarget.id)
        onSaved?.(saved!)
      } else {
        const id = await db.courses.add({
          semesterId,
          name: name.trim(),
          teacher: teacher.trim() || undefined,
          location: location.trim() || undefined,
          color,
          weekMode: 'everyWeek',
          createdAt: now,
          updatedAt: now,
        })
        const saved = await db.courses.get(id)
        onSaved?.(saved!)
      }
    } finally {
      setSaving(false)
      onClose()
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

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={isEdit ? '编辑课程' : '新建课程'}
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
              disabled={!name.trim() || !semesterId || saving}
              className="flex-1"
            >
              {saving ? '保存中…' : (isEdit ? '保存修改' : '保存课程')}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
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

          {/* 教师 */}
          <div>
            <label htmlFor={teacherId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              教师（可选）
            </label>
            <input
              id={teacherId}
              name="courseTeacher"
              autoComplete="off"
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
              placeholder="如：王老师…"
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
            />
          </div>

          {/* 教室 */}
          <div>
            <label htmlFor={locationId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              上课地点（可选）
            </label>
            <input
              id={locationId}
              name="courseLocation"
              autoComplete="off"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="如：教A-301…"
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
            />
            <p className="text-[12px] text-[var(--text-faint)] mt-1">
              添加上课时段时会自动带入，可单独修改
            </p>
          </div>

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
