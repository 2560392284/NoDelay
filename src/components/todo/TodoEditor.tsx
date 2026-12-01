import { useEffect, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { useCourses } from '@/db/repositories/queries'
import { db, type Todo } from '@/db/schema'

interface TodoEditorProps {
  open: boolean
  onClose: () => void
  /** 编辑模式传入，新增模式不传 */
  todo?: Todo
  defaultCourseId?: number
  defaultDueDate?: string
}

const PRIORITIES: { v: 0 | 1 | 2; label: string }[] = [
  { v: 0, label: '低' },
  { v: 1, label: '中' },
  { v: 2, label: '高' },
]

export function TodoEditor({
  open,
  onClose,
  todo,
  defaultCourseId,
  defaultDueDate,
}: TodoEditorProps) {
  const courses = useCourses()

  const isEdit = !!todo

  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [scope, setScope] = useState<'course' | 'daily'>('daily')
  const [courseId, setCourseId] = useState<number | ''>('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState<0 | 1 | 2>(0)
  const [saving, setSaving] = useState(false)

  // Sheet 打开时填充/重置表单
  useEffect(() => {
    if (!open) return
    if (todo) {
      setTitle(todo.title)
      setNote(todo.note ?? '')
      setScope(todo.scope)
      setCourseId(todo.courseId ?? '')
      setDueDate(todo.dueDate ?? '')
      setPriority(todo.priority)
    } else {
      setTitle('')
      setNote('')
      setScope('daily')
      setCourseId(defaultCourseId ?? '')
      setDueDate(defaultDueDate ?? '')
      setPriority(0)
    }
  }, [open, todo, defaultCourseId, defaultDueDate])

  async function handleSave() {
    if (!title.trim()) return
    setSaving(true)
    const now = new Date().toISOString()
    const data: Omit<Todo, 'id'> = {
      title: title.trim(),
      note: note.trim() || undefined,
      scope,
      courseId: scope === 'course' && courseId ? (courseId as number) : undefined,
      dueDate: scope === 'daily' && dueDate ? dueDate : undefined,
      priority,
      done: todo?.done ?? false,
      doneAt: todo?.doneAt,
      createdAt: todo?.createdAt ?? now,
      updatedAt: now,
    }
    if (todo?.id) {
      await db.todos.update(todo.id, data)
    } else {
      await db.todos.add(data)
    }
    setSaving(false)
    onClose()
  }

  async function handleDelete() {
    if (!todo?.id) return
    await db.todos.delete(todo.id)
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={isEdit ? '编辑待办' : '新建待办'}>
      <div className="space-y-4">
        {/* 标题 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            标题
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="如：完成高数第3章习题"
            className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
            autoFocus
          />
        </div>

        {/* 范围 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
            范围
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setScope('daily')}
              className={[
                'h-10 rounded-btn text-[14px] font-medium transition-colors',
                scope === 'daily'
                  ? 'bg-[var(--accent)] text-[var(--surface)]'
                  : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
              ].join(' ')}
            >
              每日待办
            </button>
            <button
              onClick={() => setScope('course')}
              className={[
                'h-10 rounded-btn text-[14px] font-medium transition-colors',
                scope === 'course'
                  ? 'bg-[var(--accent)] text-[var(--surface)]'
                  : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
              ].join(' ')}
            >
              归属课程
            </button>
          </div>
        </div>

        {/* 条件字段 */}
        {scope === 'daily' && (
          <div>
            <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              截止日期
            </label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
            />
          </div>
        )}
        {scope === 'course' && (
          <div>
            <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              选择课程
            </label>
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value ? Number(e.target.value) : '')}
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] appearance-none"
            >
              <option value="">未选择</option>
              {courses?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* 优先级 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
            优先级
          </label>
          <div className="grid grid-cols-3 gap-2">
            {PRIORITIES.map((p) => (
              <button
                key={p.v}
                onClick={() => setPriority(p.v)}
                className={[
                  'h-9 rounded-btn text-[13px] font-medium transition-colors',
                  priority === p.v
                    ? 'bg-[var(--accent)] text-[var(--surface)]'
                    : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
                ].join(' ')}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* 备注 */}
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
            备注（可选）
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            placeholder="补充说明..."
            className="w-full px-3 py-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] resize-none"
          />
        </div>

        {/* 按钮 */}
        <div className="flex gap-2 pt-2">
          {isEdit && (
            <Button
              variant="danger"
              size="md"
              onClick={handleDelete}
              className="flex-shrink-0"
            >
              删除
            </Button>
          )}
          <Button
            onClick={handleSave}
            disabled={!title.trim() || saving}
            className="flex-1"
          >
            {saving ? '保存中...' : '保存'}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
