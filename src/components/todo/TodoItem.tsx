import { useEffect, useState } from 'react'
import { Check, Pencil } from 'lucide-react'
import type { Todo, Course } from '@/db/schema'
import { db } from '@/db/schema'

interface TodoItemProps {
  todo: Todo
  course?: Course
  onToggle?: () => void
  onEdit?: () => void
}

const PRIORITY_LABEL = ['低优先级', '中优先级', '高优先级']

export function TodoItem({ todo, course, onToggle, onEdit }: TodoItemProps) {
  // 乐观状态：写入后立即反馈，等父级数据回流再让位给真实值
  const [optimistic, setOptimistic] = useState<boolean | null>(null)
  const done = optimistic ?? todo.done

  useEffect(() => {
    setOptimistic(null)
  }, [todo.done])

  async function handleToggle() {
    const next = !done
    setOptimistic(next)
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
        'group flex items-center gap-3 px-3 py-3',
        todo.done ? 'opacity-60' : '',
      ].join(' ')}
    >
      {/* 勾选圆圈 */}
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={`${todo.title}（${done ? '已完成' : '未完成'}）`}
        onClick={handleToggle}
        className={[
          'flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-[background-color,border-color,transform] duration-checked',
          done
            ? 'bg-[var(--accent)] border-[var(--accent)] scale-100'
            : 'border-[var(--border)] hover:border-[var(--accent)]',
        ].join(' ')}
      >
        {done && <Check size={12} className="text-[var(--surface)]" strokeWidth={3} aria-hidden="true" />}
      </button>

      {/* 内容 */}
      <div className="flex-1 min-w-0">
        <div
          className={[
            'text-[15px] transition-colors duration-checked break-words',
            done ? 'line-through text-[var(--text-faint)]' : 'text-[var(--text)]',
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
          <span className={priorityColor} aria-label={PRIORITY_LABEL[todo.priority]}>
            <span aria-hidden="true">{'●'.repeat(todo.priority + 1)}</span>
          </span>
        </div>
      </div>

      {/* 编辑按钮 */}
      <button
        type="button"
        onClick={onEdit}
        className="w-9 h-9 flex-shrink-0 rounded-btn flex items-center justify-center text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
        aria-label={`编辑待办：${todo.title}`}
      >
        <Pencil size={14} aria-hidden="true" />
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
