import { useMemo, useState } from 'react'
import { Plus, Timer } from 'lucide-react'
import {
  useAllTodos,
  useSemester,
  useSessionsByWeek,
  useTodayPomodoro,
} from '@/db/repositories/queries'
import {
  formatDate,
  getMondayOf,
  getWeekDates,
  getWeekNumber,
  parseDate,
  todayStr,
  weekdayName,
} from '@/lib/date'
import { TodoItem } from '@/components/todo/TodoItem'
import { TodoEditor } from '@/components/todo/TodoEditor'
import { WeekSwitcher } from '@/components/timetable/WeekSwitcher'
import { DayTimeline } from '@/components/planner/DayTimeline'
import { WeekPlanList } from '@/components/planner/WeekPlanList'
import { usePlatform } from '@/hooks/usePlatform'
import type { Todo } from '@/db/schema'

// ========== 类型 ==========

type ViewMode = 'day' | 'week'
type TodoEditorMode = null | { kind: 'new' } | { kind: 'edit'; target: Todo }

interface FocusSummary {
  count: number
  minutes: number
}

// ========== 页面 ==========

export default function Planner() {
  const platform = usePlatform()
  const semester = useSemester()
  const [viewMode, setViewMode] = useState<ViewMode>('day')
  const [selectedDate, setSelectedDate] = useState<string>(todayStr)
  const [editorMode, setEditorMode] = useState<TodoEditorMode>(null)

  // 选中日期所在的周
  const weekMonday = useMemo(() => getMondayOf(parseDate(selectedDate)), [selectedDate])
  const weekDates = useMemo(() => getWeekDates(weekMonday), [weekMonday])
  const sessions = useSessionsByWeek(formatDate(weekMonday))
  const allTodos = useAllTodos()
  const pomodoros = useTodayPomodoro(selectedDate)

  const weekNum = useMemo(
    () => (semester ? getWeekNumber(semester.startDate, weekMonday) : 1),
    [semester, weekMonday]
  )
  // 当前自然周的周次，用于隐藏「回到本周」并限制翻周范围
  const currentWeekNum = useMemo(
    () => (semester ? getWeekNumber(semester.startDate, new Date()) : 1),
    [semester]
  )

  // 待办按日期分组，周视图与日视图共用
  const todosByDate = useMemo(() => {
    const map = new Map<string, Todo[]>()
    for (const t of allTodos ?? []) {
      if (t.scope !== 'daily' || !t.dueDate) continue
      const list = map.get(t.dueDate) ?? []
      list.push(t)
      map.set(t.dueDate, list)
    }
    for (const [key, list] of map) map.set(key, sortTodos(list))
    return map
  }, [allTodos])

  const dayOfWeek = parseDate(selectedDate).getDay() || 7
  const daySessions = useMemo(
    () =>
      (sessions ?? [])
        .filter((s) => s.dayOfWeek === dayOfWeek)
        .sort((a, b) => a.startPeriod - b.startPeriod),
    [sessions, dayOfWeek]
  )

  const dayTodos = todosByDate.get(selectedDate) ?? []
  // 设了时刻的落到时间轴，其余留在下方列表，避免同一条待办出现两次
  const timedTodos = dayTodos.filter((t) => t.dueAt)
  const untimedTodos = dayTodos.filter((t) => !t.dueAt)

  // 无日期的课程待办，只列未完成的
  const courseTodos = useMemo(
    () => sortTodos((allTodos ?? []).filter((t) => t.scope === 'course' && !t.done)),
    [allTodos]
  )

  const focus = useMemo<FocusSummary>(() => {
    const list = (pomodoros ?? []).filter((p) => p.mode === 'focus' && p.completed)
    return {
      count: list.length,
      minutes: list.reduce((sum, p) => sum + (p.actualMinutes ?? 0), 0),
    }
  }, [pomodoros])

  if (!semester) {
    return <div className="text-center py-12 text-[var(--text-muted)]">正在加载…</div>
  }

  function shiftWeek(days: number) {
    const d = parseDate(selectedDate)
    d.setDate(d.getDate() + days)
    setSelectedDate(formatDate(d))
  }

  const openNew = () => setEditorMode({ kind: 'new' })
  const openEdit = (todo: Todo) => setEditorMode({ kind: 'edit', target: todo })
  const closeEditor = () => setEditorMode(null)
  const isDesktop = platform === 'desktop'

  return (
    <div className="space-y-4">
      {/* 头部：标题 + 日/周切换 */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">计划</h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
            {viewMode === 'day' ? '看某一天的时间怎么排' : '看这一周的负荷分布'}
          </p>
        </div>
        <ViewToggle value={viewMode} onChange={setViewMode} />
      </div>

      <WeekSwitcher
        weekNum={weekNum}
        semesterTotalWeeks={semester.totalWeeks}
        isCurrentWeek={weekNum === currentWeekNum}
        canPrev={weekNum > 1}
        canNext={weekNum < semester.totalWeeks}
        onPrev={() => shiftWeek(-7)}
        onNext={() => shiftWeek(7)}
        onJumpToToday={() => setSelectedDate(todayStr())}
      />

      {viewMode === 'day' ? (
        <div className="space-y-3">
          <DateStrip dates={weekDates} selected={selectedDate} onSelect={setSelectedDate} />

          <div className={isDesktop ? 'flex gap-5 items-start' : 'space-y-5'}>
            <div className="flex-1 min-w-0 rounded-card border border-[var(--border)] bg-surface p-3">
              <DayTimeline
                sessions={daySessions}
                timedTodos={timedTodos}
                onAddTodo={openNew}
                onEditTodo={openEdit}
              />
            </div>
            <div className={isDesktop ? 'w-[260px] shrink-0' : ''}>
              <TodoPanel
                untimedTodos={untimedTodos}
                courseTodos={courseTodos}
                focus={focus}
                onCreate={openNew}
                onEdit={openEdit}
              />
            </div>
          </div>
        </div>
      ) : (
        <WeekPlanList
          weekDates={weekDates}
          sessions={sessions ?? []}
          todosByDate={todosByDate}
          onEditTodo={openEdit}
          columns={isDesktop ? 2 : 1}
        />
      )}

      <TodoEditor
        open={editorMode !== null}
        onClose={closeEditor}
        todo={editorMode?.kind === 'edit' ? editorMode.target : undefined}
        defaultDueDate={selectedDate}
      />
    </div>
  )
}

// ========== 日/周切换 ==========

function ViewToggle({ value, onChange }: { value: ViewMode; onChange: (v: ViewMode) => void }) {
  const options: { v: ViewMode; label: string }[] = [
    { v: 'day', label: '日' },
    { v: 'week', label: '周' },
  ]

  return (
    <div className="flex p-0.5 rounded-btn bg-[var(--surface-2)] shrink-0" role="group" aria-label="视图切换">
      {options.map((item) => (
        <button
          key={item.v}
          type="button"
          onClick={() => onChange(item.v)}
          aria-pressed={value === item.v}
          className={[
            'h-8 px-3.5 rounded-[10px] text-[13px] font-medium transition-colors',
            value === item.v
              ? 'bg-surface text-[var(--accent)] shadow-sm'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]',
          ].join(' ')}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

// ========== 日期条 ==========

function DateStrip({
  dates,
  selected,
  onSelect,
}: {
  dates: string[]
  selected: string
  onSelect: (date: string) => void
}) {
  const today = todayStr()

  return (
    <div className="grid grid-cols-7 gap-1" role="group" aria-label="选择日期">
      {dates.map((dateStr) => {
        const isSelected = dateStr === selected
        const isToday = dateStr === today
        const date = parseDate(dateStr)

        return (
          <button
            key={dateStr}
            type="button"
            onClick={() => onSelect(dateStr)}
            aria-pressed={isSelected}
            aria-label={`${weekdayName(dateStr)} ${date.getMonth() + 1}月${date.getDate()}日${isToday ? ' 今天' : ''}`}
            className={[
              'h-[58px] flex flex-col items-center justify-center rounded-btn transition-colors',
              isSelected
                ? 'bg-[var(--accent)] text-[var(--surface)]'
                : 'bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]',
            ].join(' ')}
          >
            <span className="text-[11px] leading-none">{weekdayName(dateStr).replace('周', '')}</span>
            <span className="text-[16px] font-semibold tabular-nums leading-none mt-1.5">
              {date.getDate()}
            </span>
            <span
              className={[
                'w-1 h-1 rounded-full mt-1',
                isToday ? (isSelected ? 'bg-white/70' : 'bg-[var(--accent)]') : 'bg-transparent',
              ].join(' ')}
              aria-hidden="true"
            />
          </button>
        )
      })}
    </div>
  )
}

// ========== 待办面板 ==========

function TodoPanel({
  untimedTodos,
  courseTodos,
  focus,
  onCreate,
  onEdit,
}: {
  untimedTodos: Todo[]
  courseTodos: Todo[]
  focus: FocusSummary
  onCreate: () => void
  onEdit: (todo: Todo) => void
}) {
  return (
    <div className="space-y-4">
      {/* 当天待办：只放没设时刻的，设了时刻的在时间轴上 */}
      <section className="rounded-card border border-[var(--border)] bg-surface">
        <div className="px-4 pt-3 pb-1">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase">
              当天待办
            </h2>
            <button
              type="button"
              onClick={onCreate}
              className="h-7 px-2.5 rounded-btn text-[12px] text-[var(--accent)] font-medium hover:bg-[var(--accent-soft)] transition-colors flex items-center gap-1"
            >
              <Plus size={14} aria-hidden="true" />
              新建
            </button>
          </div>
          <p className="text-[11px] text-[var(--text-faint)] mt-0.5">
            未设时刻，填了时刻会出现在时间轴上
          </p>
        </div>
        {untimedTodos.length === 0 ? (
          <div className="px-4 py-8 text-center text-[13px] text-[var(--text-faint)]">
            还没有待办
          </div>
        ) : (
          <div className="px-2 pb-1 divide-y divide-[var(--border)]">
            {untimedTodos.map((t) => (
              <TodoItem key={t.id} todo={t} onEdit={() => onEdit(t)} />
            ))}
          </div>
        )}
      </section>

      {/* 课程待办：无具体日期，可随时勾掉 */}
      {courseTodos.length > 0 && (
        <section className="rounded-card border border-[var(--border)] bg-surface">
          <div className="px-4 pt-3 pb-1">
            <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase">
              课程待办
            </h2>
            <p className="text-[11px] text-[var(--text-faint)] mt-0.5">未设定日期的作业与任务</p>
          </div>
          <div className="px-2 pb-1 divide-y divide-[var(--border)]">
            {courseTodos.map((t) => (
              <TodoItem key={t.id} todo={t} onEdit={() => onEdit(t)} />
            ))}
          </div>
        </section>
      )}

      {/* 当天专注小结 */}
      {focus.count > 0 && (
        <section className="rounded-card border border-[var(--border)] bg-surface px-4 py-3 flex items-center gap-3">
          <Timer size={18} className="text-[var(--accent)] shrink-0" aria-hidden="true" />
          <div className="text-[13px] text-[var(--text-muted)]">
            当天专注{' '}
            <span className="font-semibold text-[var(--text)] tabular-nums">{focus.minutes}</span> 分钟
            {' · '}
            {focus.count} 段
          </div>
        </section>
      )}
    </div>
  )
}

// ========== 工具 ==========

/** 未完成在前；再按是否有时刻（有时刻的按时间升序在前），最后按优先级与创建时间 */
function sortTodos(list: Todo[]): Todo[] {
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return Number(a.done) - Number(b.done)
    if (a.dueAt && b.dueAt && a.dueAt !== b.dueAt) return a.dueAt.localeCompare(b.dueAt)
    if (a.dueAt && !b.dueAt) return -1
    if (!a.dueAt && b.dueAt) return 1
    if (a.priority !== b.priority) return b.priority - a.priority
    return a.createdAt.localeCompare(b.createdAt)
  })
}
