import { useState, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useAllTodos, useCourses } from '@/db/repositories/queries'
import { TodoItem } from '@/components/todo/TodoItem'
import { TodoEditor } from '@/components/todo/TodoEditor'
import { usePlatform } from '@/hooks/usePlatform'
import type { Todo } from '@/db/schema'

const ALL = '__all__'
const PRIORITY_ALL = 'all'

export default function Todos() {
  const platform = usePlatform()
  const allTodos = useAllTodos()
  const courses = useCourses()
  // editorMode: null | { kind: 'new' } | { kind: 'edit'; target: Todo }
  const [editorMode, setEditorMode] = useState<null | { kind: 'new' } | { kind: 'edit'; target: Todo }>(null)

  // 筛选写进 URL，刷新与前进后退都能还原
  const [searchParams, setSearchParams] = useSearchParams()
  const filterCourse = searchParams.get('course') ?? ALL
  const filterPriority = searchParams.get('priority') ?? PRIORITY_ALL

  function setFilterCourse(v: string) {
    const next = new URLSearchParams(searchParams)
    if (v === ALL) next.delete('course')
    else next.set('course', v)
    setSearchParams(next, { replace: true })
  }

  function setFilterPriority(v: string) {
    const next = new URLSearchParams(searchParams)
    if (v === PRIORITY_ALL) next.delete('priority')
    else next.set('priority', v)
    setSearchParams(next, { replace: true })
  }

  const courseMap = useMemo(() => {
    const m = new Map((courses ?? []).map((c) => [c.id!, c]))
    return m
  }, [courses])

  // 过滤
  const filtered = useMemo(() => {
    let list = allTodos ?? []
    if (filterCourse !== ALL) {
      const cid = Number(filterCourse)
      list = list.filter((t) => t.courseId === cid || (!t.courseId && cid === -1))
    }
    if (filterPriority !== PRIORITY_ALL) {
      list = list.filter((t) => t.priority === Number(filterPriority))
    }
    return list
  }, [allTodos, filterCourse, filterPriority])

  const pending = filtered.filter((t) => !t.done)
  const completed = filtered.filter((t) => t.done)

  const openEdit = (t: Todo) => setEditorMode({ kind: 'edit', target: t })
  const closeEditor = () => setEditorMode(null)

  const totalCount = allTodos?.length ?? 0
  const unassignedCount = (allTodos ?? []).filter((t) => !t.courseId).length

  const shared = {
    pending, completed, courseMap, courses, filterCourse, filterPriority,
    setFilterCourse, setFilterPriority, openEdit, editorMode, closeEditor,
    totalCount, unassignedCount,
  }

  return platform === 'desktop' ? (
    <TodosDesktop {...shared} onNew={() => setEditorMode({ kind: 'new' })} />
  ) : (
    <TodosMobile {...shared} onNew={() => setEditorMode({ kind: 'new' })} />
  )
}

// ========== 移动端 ==========

interface TodosProps {
  pending: any[]
  completed: any[]
  courseMap: Map<number, any>
  courses: any[] | undefined
  filterCourse: string
  filterPriority: string
  setFilterCourse: (v: string) => void
  setFilterPriority: (v: string) => void
  onNew: () => void
  openEdit: (t: Todo) => void
  editorMode: null | { kind: 'new' } | { kind: 'edit'; target: Todo }
  closeEditor: () => void
  totalCount: number
  unassignedCount: number
}

function TodosMobile({ pending, completed, courseMap, onNew, openEdit, editorMode, closeEditor }: TodosProps) {
  const editorOpen = editorMode !== null
  const editTarget = editorMode?.kind === 'edit' ? editorMode.target : undefined

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-[22px] font-bold">全部待办</h1>
        <button onClick={onNew}
          className="h-11 px-4 rounded-btn bg-[var(--accent)] text-[var(--surface)] font-medium flex items-center gap-2 hover:opacity-90">
          <Plus size={18} /> 新建
        </button>
      </div>

      {pending.length > 0 && (
        <section>
          <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase mb-2">
            进行中（{pending.length}）
          </h2>
          <div className="rounded-card bg-surface border border-[var(--border)] divide-y divide-[var(--border)]">
            {pending.map((t) => (
              <TodoItem key={t.id} todo={t}
                course={t.courseId ? courseMap.get(t.courseId) : undefined}
                onEdit={() => openEdit(t)} />
            ))}
          </div>
        </section>
      )}

      {completed.length > 0 && (
        <section>
          <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase mb-2">
            已完成（{completed.length}）
          </h2>
          <div className="rounded-card bg-surface border border-[var(--border)] divide-y divide-[var(--border)]">
            {completed.map((t) => (
              <TodoItem key={t.id} todo={t}
                course={t.courseId ? courseMap.get(t.courseId) : undefined}
                onEdit={() => openEdit(t)} />
            ))}
          </div>
        </section>
      )}

      {pending.length === 0 && completed.length === 0 && (
        <div className="rounded-card bg-surface-2 p-8 text-center">
          <p className="text-[15px] text-[var(--text-muted)]">还没有待办，点右上角「新建」开始</p>
        </div>
      )}

      <TodoEditor open={editorOpen} onClose={closeEditor} todo={editTarget} />
    </div>
  )
}

// ========== 桌面端（双栏）==========

function TodosDesktop({ pending, completed, courseMap, courses, filterCourse, filterPriority, setFilterCourse, setFilterPriority, onNew, openEdit, editorMode, closeEditor, totalCount, unassignedCount }: TodosProps) {
  const editorOpen = editorMode !== null
  const editTarget = editorMode?.kind === 'edit' ? editorMode.target : undefined

  // 按课程分组统计
  const counts = new Map<number, number>()
  for (const t of [...pending, ...completed]) {
    if (t.courseId) counts.set(t.courseId, (counts.get(t.courseId) ?? 0) + 1)
  }

  return (
    <>
      <div className="flex gap-6">
        {/* 左侧筛选栏 */}
        <aside className="w-[200px] flex-shrink-0 space-y-5">
          <button type="button" onClick={onNew}
            className="w-full h-10 rounded-btn bg-[var(--accent)] text-[var(--surface)] font-medium flex items-center justify-center gap-2 hover:opacity-90">
            <Plus size={16} aria-hidden="true" /> 新建待办
          </button>

          {/* 课程分组 */}
          <div>
            <div className="text-[13px] font-semibold text-[var(--text-muted)] mb-2 uppercase tracking-[0.04em]">课程</div>
            <div className="space-y-1">
              <button type="button" onClick={() => setFilterCourse(ALL)} aria-pressed={filterCourse === ALL}
                className={[
                  'w-full text-left px-3 py-1.5 rounded-btn text-[13px] transition-colors',
                  filterCourse === ALL ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)]',
                ].join(' ')}>
                全部 <span className="float-right tabular-nums">{totalCount}</span>
              </button>
              <button type="button" onClick={() => setFilterCourse('-1')} aria-pressed={filterCourse === '-1'}
                className={[
                  'w-full text-left px-3 py-1.5 rounded-btn text-[13px] transition-colors',
                  filterCourse === '-1' ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)]',
                ].join(' ')}>
                未归属课程 <span className="float-right tabular-nums">{unassignedCount}</span>
              </button>
              {(courses ?? []).map((c) => (
                <button type="button" key={c.id} onClick={() => setFilterCourse(String(c.id))} aria-pressed={filterCourse === String(c.id)}
                  className={[
                    'w-full text-left px-3 py-1.5 rounded-btn text-[13px] transition-colors',
                    filterCourse === String(c.id) ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)]',
                  ].join(' ')}>
                  {c.name} <span className="float-right tabular-nums">{counts.get(c.id!) ?? 0}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 优先级 */}
          <div>
            <div className="text-[13px] font-semibold text-[var(--text-muted)] mb-2 uppercase tracking-[0.04em]">优先级</div>
            <div className="space-y-1">
              {[PRIORITY_ALL, '2', '1', '0'].map((p) => (
                <button type="button" key={p} onClick={() => setFilterPriority(p)} aria-pressed={filterPriority === p}
                  className={[
                    'w-full text-left px-3 py-1.5 rounded-btn text-[13px] transition-colors',
                    filterPriority === p ? 'bg-[var(--accent-soft)] text-[var(--accent)]' : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)]',
                  ].join(' ')}>
                  {p === PRIORITY_ALL ? '全部' : p === '2' ? '高' : p === '1' ? '中' : '低'}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* 右侧内容 */}
        <main className="flex-1 min-w-0 space-y-5">
          <h1 className="text-[20px] font-bold">全部待办</h1>

          {pending.length > 0 && (
            <div className="rounded-card bg-surface border border-[var(--border)] p-4">
              <div className="text-[13px] font-semibold text-[var(--text-muted)] mb-3 uppercase tracking-[0.04em]">
                进行中 · {pending.length}
              </div>
              <div className="space-y-1">
                {pending.map((t) => (
                  <TodoItem key={t.id} todo={t}
                    course={t.courseId ? courseMap.get(t.courseId) : undefined}
                    onEdit={() => openEdit(t)} />
                ))}
              </div>
            </div>
          )}

          {completed.length > 0 && (
            <div className="rounded-card bg-surface border border-[var(--border)] p-4">
              <div className="text-[13px] font-semibold text-[var(--text-muted)] mb-3 uppercase tracking-[0.04em]">
                已完成 · {completed.length}
              </div>
              <div className="space-y-1">
                {completed.map((t) => (
                  <TodoItem key={t.id} todo={t}
                    course={t.courseId ? courseMap.get(t.courseId) : undefined}
                    onEdit={() => openEdit(t)} />
                ))}
              </div>
            </div>
          )}

          {pending.length === 0 && completed.length === 0 && (
            <div className="rounded-card bg-surface-2 p-12 text-center">
              <p className="text-[15px] text-[var(--text-muted)]">还没有待办，点左侧「新建待办」开始</p>
            </div>
          )}
        </main>
      </div>
      <TodoEditor open={editorOpen} onClose={closeEditor} todo={editTarget} />
    </>
  )
}
