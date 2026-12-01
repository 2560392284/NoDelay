import { useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import type { Todo, Course } from '@/db/schema'
import { db } from '@/db/schema'

interface TodoItemProps {
  todo: Todo
  course?: Course
  onToggle?: () => void
  onEdit?: () => void
}

export function TodoItem({ todo, course, onToggle, onEdit }: TodoItemProps) {
  const [localDone, setLocalDone] = useState(todo.done)

  async function handleToggle() {
    const next = !localDone
    setLocalDone(next) // 乐观更新
    const now = new Date().toISOString()
    await db.todos.update(todo.id!, {
      done: next,
      doneAt: next ? now : undefined,
      updatedAt: now,
    })
    onToggle?.()
  }

  const priorityColor =
    todo.priority === 2 ? 'text-[var(--danger)]'
    : todo.priority === 1 ? 'text-[var(--accent)]'
    : 'text-[var(--text-faint)]'

  // 逾期标记
  const isOverdue =
    !todo.done && todo.scope === 'daily' && todo.dueDate
      ? todo.dueDate < today()
      : false

  return (
    <div
      className={[
        'group flex items-center gap-3 px-3 py-3 rounded-btn transition-opacity',
        todo.done ? 'opacity-60' : '',
      ].join(' ')}
    >
      {/* 勾选圆圈 */}
      <button
        onClick={handleToggle}
        className={[
          'flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-checked',
          localDone
            ? 'bg-[var(--accent)] border-[var(--accent)] scale-100'
            : 'border-[var(--border)] hover:border-[var(--accent)]',
        ].join(' ')}
        aria-label={localDone ? '标记为未完成' : '标记为已完成'}
      >
        {localDone && <Check size={12} className="text-[var(--surface)]" strokeWidth={3} />}
      </button>

      {/* 内容 */}
      <div className="flex-1 min-w-0">
        <div
          className={[
            'text-[15px] transition-all duration-checked',
            localDone ? 'line-through text-[var(--text-faint)]' : 'text-[var(--text)]',
          ].join(' ')}
        >
          {todo.title}
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-[12px]">
          {course && (
            <span className="text-[var(--accent)] truncate max-w-[120px]">{course.name}</span>
          )}
          {todo.scope === 'daily' && todo.dueDate && (
            <span className={isOverdue ? 'text-[var(--danger)]' : 'text-[var(--text-faint)]'}>
              {todo.dueDate}
              {isOverdue && ' 已逾期'}
            </span>
          )}
          <span className={priorityColor}>
            {'●'.repeat(todo.priority + 1)}
          </span>
        </div>
      </div>

      {/* 编辑按钮 */}
      <button
        onClick={onEdit}
        className="w-8 h-8 rounded-btn flex items-center justify-center text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
        aria-label="编辑待办"
      >
        <Pencil size={14} />
      </button>
    </div>
  )
}

function today(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
