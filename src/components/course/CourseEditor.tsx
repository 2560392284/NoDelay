import { useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { COURSE_COLOR_KEYS, COURSE_COLORS } from '@/lib/colors'
import { db, type Course } from '@/db/schema'

interface CourseEditorProps {
  open: boolean
  onClose: () => void
  semesterId: number | undefined
  onSaved?: (course: Course) => void
}

export function CourseEditor({ open, onClose, semesterId, onSaved }: CourseEditorProps) {
  const [name, setName] = useState('')
  const [teacher, setTeacher] = useState('')
  const [color, setColor] = useState(COURSE_COLOR_KEYS[0])
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!name.trim() || !semesterId) return
    setSaving(true)
    const now = new Date().toISOString()
    const id = await db.courses.add({
      semesterId,
      name: name.trim(),
      teacher: teacher.trim() || undefined,
      color,
      weekMode: 'everyWeek',
      createdAt: now,
      updatedAt: now,
    })
    const saved = await db.courses.get(id)
    setSaving(false)
    onSaved?.(saved!)
    // 重置
    setName('')
    setTeacher('')
    setColor(COURSE_COLOR_KEYS[0])
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="新建课程">
      <div className="space-y-4">
        {/* 课程名 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            课程名称
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="如：高等数学"
            className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
            autoFocus
          />
        </div>

        {/* 教师 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            教师（可选）
          </label>
          <input
            value={teacher}
            onChange={(e) => setTeacher(e.target.value)}
            placeholder="如：王老师"
            className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
          />
        </div>

        {/* 颜色 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
            课程颜色
          </label>
          <div className="flex gap-2 flex-wrap">
            {COURSE_COLOR_KEYS.map((key) => {
              const c = COURSE_COLORS[key]
              const selected = color === key
              return (
                <button
                  key={key}
                  onClick={() => setColor(key)}
                  className={[
                    'w-8 h-8 rounded-btn transition-all',
                    selected ? 'ring-2 ring-offset-2 ring-[var(--accent)] scale-110' : 'hover:scale-105',
                  ].join(' ')}
                  style={{ backgroundColor: c }}
                  aria-label={key}
                />
              )
            })}
          </div>
        </div>

        {/* 保存按钮 */}
        <div className="pt-2">
          <Button
            onClick={handleSave}
            disabled={!name.trim() || !semesterId || saving}
            className="w-full"
          >
            {saving ? '保存中...' : '保存课程'}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
