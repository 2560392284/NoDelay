import { useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { useCourses } from '@/db/repositories/queries'
import { db, type CourseSession } from '@/db/schema'
import { DEFAULT_PERIODS } from '@/lib/periods'

interface SessionEditorProps {
  open: boolean
  onClose: () => void
  onSaved?: (session: CourseSession) => void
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

export function SessionEditor({ open, onClose, onSaved }: SessionEditorProps) {
  const courses = useCourses()

  const [courseId, setCourseId] = useState<number | ''>('')
  const [dayOfWeek, setDayOfWeek] = useState(1)
  const [startPeriod, setStartPeriod] = useState(1)
  const [endPeriod, setEndPeriod] = useState(2)
  const [location, setLocation] = useState('')
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    if (!courseId) return
    setSaving(true)
    const now = new Date().toISOString()
    const id = await db.courseSessions.add({
      courseId: courseId as number,
      dayOfWeek,
      startPeriod: Math.min(startPeriod, endPeriod),
      endPeriod: Math.max(startPeriod, endPeriod),
      location: location.trim() || undefined,
      createdAt: now,
      updatedAt: now,
    })
    const saved = await db.courseSessions.get(id)
    setSaving(false)
    onSaved?.(saved!)
    // 重置（保留选中的课程）
    setDayOfWeek(1)
    setStartPeriod(1)
    setEndPeriod(2)
    setLocation('')
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title="添加上课时段">
      <div className="space-y-4">
        {/* 选择课程 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            归属课程
          </label>
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value ? Number(e.target.value) : '')}
            className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] appearance-none"
          >
            <option value="">-- 请先创建课程 --</option>
            {courses?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* 星期 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
            星期
          </label>
          <div className="grid grid-cols-7 gap-1.5">
            {WEEKDAYS.map((w) => (
              <button
                key={w.v}
                onClick={() => setDayOfWeek(w.v)}
                className={[
                  'h-9 rounded-btn text-[13px] transition-colors',
                  dayOfWeek === w.v
                    ? 'bg-[var(--accent)] text-[var(--surface)]'
                    : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
                ].join(' ')}
              >
                {w.label.slice(-1)}
              </button>
            ))}
          </div>
        </div>

        {/* 节次 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            节次
          </label>
          <div className="flex items-center gap-2">
            <select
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
            <select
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

        {/* 地点 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            教室（可选）
          </label>
          <input
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="如：教A-301"
            className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
          />
        </div>

        <Button
          onClick={handleSave}
          disabled={!courseId || saving}
          className="w-full"
        >
          {saving ? '保存中...' : '保存时段'}
        </Button>
      </div>
    </Sheet>
  )
}
