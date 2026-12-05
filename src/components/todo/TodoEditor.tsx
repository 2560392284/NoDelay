import { useEffect, useId, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { useCourses } from '@/db/repositories/queries'
import { db, type Todo } from '@/db/schema'
import { usePlatform } from '@/hooks/usePlatform'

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
  const platform = usePlatform()
  const courses = useCourses()

  const isEdit = !!todo

  const titleId = useId()
  const dueDateId = useId()
  const dueTimeId = useId()
  const courseSelectId = useId()
  const noteId = useId()

  const [title, setTitle] = useState('')
  const [note, setNote] = useState('')
  const [scope, setScope] = useState<'course' | 'daily'>('daily')
  const [courseId, setCourseId] = useState<number | ''>('')
  const [dueDate, setDueDate] = useState('')
  const [dueTime, setDueTime] = useState('')
  const [priority, setPriority] = useState<0 | 1 | 2>(0)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Sheet 打开时填充/重置表单
  useEffect(() => {
    if (!open) return
    if (todo) {
      setTitle(todo.title)
      setNote(todo.note ?? '')
      setScope(todo.scope)
      setCourseId(todo.courseId ?? '')
      setDueDate(todo.dueDate ?? '')
      setDueTime(todo.dueAt ?? '')
      setPriority(todo.priority)
    } else {
      setTitle('')
      setNote('')
      setScope('daily')
      setCourseId(defaultCourseId ?? '')
      setDueDate(defaultDueDate ?? '')
      setDueTime('')
      setPriority(0)
    }
  }, [open, todo, defaultCourseId, defaultDueDate])

  async function handleSave() {
    if (!title.trim()) return
    setSaving(true)
    const now = new Date().toISOString()
    const nextDueDate = scope === 'daily' && dueDate ? dueDate : undefined
    // 时刻依赖日期才有意义，没选日期就清空
    const nextDueAt = scope === 'daily' && dueDate && dueTime ? dueTime : undefined
    // 截止时间改过就重新允许提醒；沿用原值则保留已提醒标记
    const dueChanged = nextDueDate !== todo?.dueDate || nextDueAt !== todo?.dueAt

    const data: Omit<Todo, 'id'> = {
      title: title.trim(),
      note: note.trim() || undefined,
      scope,
      courseId: scope === 'course' && courseId ? (courseId as number) : undefined,
      dueDate: nextDueDate,
      dueAt: nextDueAt,
      reminded: dueChanged ? false : todo?.reminded,
      priority,
      done: todo?.done ?? false,
      doneAt: todo?.doneAt,
      createdAt: todo?.createdAt ?? now,
      updatedAt: now,
    }
    try {
      if (todo?.id) {
        await db.todos.update(todo.id, data)
      } else {
        await db.todos.add(data)
      }
    } finally {
      setSaving(false)
      onClose()
    }
  }

  async function handleDelete() {
    if (!todo?.id) return
    await db.todos.delete(todo.id)
    setConfirmOpen(false)
    onClose()
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={isEdit ? '编辑待办' : '新建待办'}
        footer={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              onClick={onClose}
              className="flex-shrink-0"
            >
              取消
            </Button>
            {isEdit && (
              <Button
                variant="danger"
                size="md"
                onClick={() => setConfirmOpen(true)}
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
              {saving ? '保存中…' : '保存'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* 标题 */}
          <div>
            <label htmlFor={titleId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              标题
            </label>
            <input
              id={titleId}
              name="todoTitle"
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="如：完成高数第3章习题…"
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
              autoFocus={platform === 'desktop'}
            />
          </div>

          {/* 范围 */}
          <div>
            <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
              范围
            </span>
            <div className="grid grid-cols-2 gap-2" role="group" aria-label="待办范围">
              <button
                type="button"
                onClick={() => setScope('daily')}
                aria-pressed={scope === 'daily'}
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
                type="button"
                onClick={() => setScope('course')}
                aria-pressed={scope === 'course'}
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={dueDateId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
                  截止日期
                </label>
                <input
                  id={dueDateId}
                  name="dueDate"
                  type="date"
                  value={dueDate}
                  onChange={(e) => {
                    setDueDate(e.target.value)
                    if (!e.target.value) setDueTime('')
                  }}
                  className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
                />
              </div>
              <div>
                <label htmlFor={dueTimeId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
                  时刻（可选）
                </label>
                <input
                  id={dueTimeId}
                  name="dueTime"
                  type="time"
                  step={300}
                  value={dueTime}
                  disabled={!dueDate}
                  onChange={(e) => setDueTime(e.target.value)}
                  className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] disabled:opacity-50"
                />
                <p className="text-[11px] text-[var(--text-faint)] mt-1">
                  {dueDate ? '到点会提醒，并显示在计划时间轴上' : '先选日期再填时刻'}
                </p>
              </div>
            </div>
          )}
          {scope === 'course' && (
            <div>
              <label htmlFor={courseSelectId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
                选择课程
              </label>
              <select
                id={courseSelectId}
                name="todoCourseId"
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
            <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
              优先级
            </span>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="优先级">
              {PRIORITIES.map((p) => (
                <button
                  key={p.v}
                  type="button"
                  onClick={() => setPriority(p.v)}
                  aria-pressed={priority === p.v}
                  aria-label={`${p.label}优先级`}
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
            <label htmlFor={noteId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              备注（可选）
            </label>
            <textarea
              id={noteId}
              name="todoNote"
              autoComplete="off"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="补充说明…"
              className="w-full px-3 py-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] resize-none"
            />
          </div>

        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        title="删除这条待办？"
        description="删除后无法恢复。"
        confirmLabel="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
