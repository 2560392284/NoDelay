import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Timer } from 'lucide-react'
import { useTodayTodos, useCourses, useSessionsByWeek, useTodayPomodoro } from '@/db/repositories/queries'
import { getMondayOf, todayStr, parseDate } from '@/lib/date'
import { formatPeriodRange } from '@/lib/periods'
import { COURSE_COLORS } from '@/lib/colors'
import { TodoItem } from '@/components/todo/TodoItem'
import { TodoEditor } from '@/components/todo/TodoEditor'
import { usePlatform } from '@/hooks/usePlatform'
import type { Todo } from '@/db/schema'

type TodoEditorMode = null | { kind: 'new' } | { kind: 'edit'; target: Todo }

export default function Today() {
  const platform = usePlatform()
  const courses = useCourses()
  const today = todayStr()
  const todos = useTodayTodos(today)
  const weekMonday = useMemo(() => getMondayOf(new Date()), [])
  const sessions = useSessionsByWeek(formatDate(weekMonday))
  const [editorMode, setEditorMode] = useState<TodoEditorMode>(null)

  // 共享逻辑
  const courseMap = useMemo(() => {
    const m = new Map<number, NonNullable<typeof courses>[number]>()
    for (const c of courses ?? []) m.set(c.id!, c)
    return m
  }, [courses])

  const dayOfWeek = new Date().getDay() || 7
  const todaySessions = useMemo(() => {
    return (sessions ?? []).filter((s) => s.dayOfWeek === dayOfWeek)
  }, [sessions, dayOfWeek])

  const doneCount = todos?.filter((t) => t.done).length ?? 0
  const totalCount = todos?.length ?? 0
  const progress = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0
  const greeting = getGreeting()

  // 今日专注：桌面端右栏用，避免整页只有两张卡片
  const pomodoros = useTodayPomodoro(today)
  const focusStats = useMemo(() => {
    const list = (pomodoros ?? []).filter((p) => p.completed && p.mode === 'focus')
    return {
      count: list.length,
      minutes: list.reduce((sum, p) => sum + (p.actualMinutes ?? p.plannedMinutes), 0),
    }
  }, [pomodoros])

  const openNew = () => setEditorMode({ kind: 'new' })
  const openEdit = (t: Todo) => setEditorMode({ kind: 'edit', target: t })
  const closeEditor = () => setEditorMode(null)

  const shared = {
    courseMap, todaySessions, todos, doneCount, totalCount, progress, greeting, today,
    openNew, openEdit, editorMode, closeEditor, focusStats,
  }

  return platform === 'desktop' ? <TodayDesktop {...shared} /> : <TodayMobile {...shared} />
}

// ========== 移动端布局（单列堆叠）==========

interface TodayMobileProps {
  courseMap: Map<number, any>
  todaySessions: any[]
  todos: any[] | undefined
  doneCount: number
  totalCount: number
  progress: number
  greeting: string
  today: string
  openNew: () => void
  openEdit: (t: Todo) => void
  editorMode: TodoEditorMode
  closeEditor: () => void
  focusStats: { count: number; minutes: number }
}

function TodayMobile({
  courseMap, todaySessions, todos, doneCount, totalCount, progress, greeting, today,
  openNew, openEdit, editorMode, closeEditor, focusStats,
}: TodayMobileProps) {
  const R = 28
  const C = 2 * Math.PI * R
  const strokeDashoffset = C - (progress / 100) * C
  const editorOpen = editorMode !== null
  const editTarget = editorMode?.kind === 'edit' ? editorMode.target : undefined

  return (
    <div className="space-y-6">
      {/* 问候 + 日期 + 进度 */}
      <div className="flex items-center gap-4">
        <div className="flex-1 min-w-0">
          <div className="text-[13px] text-[var(--text-muted)]">{formatDateLabel(today)}</div>
          <h1 className="text-[22px] font-bold text-[var(--text)] mt-0.5 truncate">{greeting}</h1>
        </div>
        {totalCount > 0 && (
          <div className="relative w-16 h-16 flex-shrink-0">
            <svg width={64} height={64} className="-rotate-90" role="img"
              aria-label={`今日待办完成进度 ${progress}%，${doneCount} / ${totalCount}`}>
              <circle cx={32} cy={32} r={R} stroke="var(--surface-2)" strokeWidth={6} fill="none" />
              <circle cx={32} cy={32} r={R} stroke="var(--accent)" strokeWidth={6} fill="none"
                strokeLinecap="round" strokeDasharray={C} strokeDashoffset={strokeDashoffset}
                className="transition-[stroke-dashoffset] duration-500" />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center text-[14px] font-bold text-[var(--text)] tabular-nums" aria-hidden="true">
              {doneCount}/{totalCount}
            </div>
          </div>
        )}
      </div>

      <CourseListMobile todaySessions={todaySessions} courseMap={courseMap} />

      <TodoSectionMobile todos={todos} courseMap={courseMap} openNew={openNew} openEdit={openEdit} />

      {/* 移动端没有独立专注卡位，直接复用桌面那张，保证两端口径一致 */}
      <FocusCard focusStats={focusStats} />

      <TodoEditor open={editorOpen} onClose={closeEditor} todo={editTarget} defaultDueDate={today} />
    </div>
  )
}

function CourseListMobile({ todaySessions, courseMap }: { todaySessions: any[]; courseMap: Map<number, any> }) {
  return (
    <section>
      <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase mb-2">
        今日课程
      </h2>
      {todaySessions.length === 0 ? (
        <div className="rounded-card bg-surface-2 p-4 text-center text-[13px] text-[var(--text-faint)]">今天没有课</div>
      ) : (
        <div className="space-y-2">
          {todaySessions.map((s) => {
            const course = s.course ?? courseMap.get(s.courseId)
            if (!course) return null
            return (
              <div key={s.id} className="rounded-card bg-surface p-3 border border-[var(--border)]">
                <div className="flex items-center gap-3">
                  <div className="w-1 h-10 rounded-btn flex-shrink-0" style={{ backgroundColor: COURSE_COLORS[course.color] }} />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-[15px]" style={{ color: COURSE_COLORS[course.color] }}>{course.name}</div>
                    <div className="text-[12px] text-[var(--text-muted)] tabular-nums mt-0.5">
                      {formatPeriodRange(s.startPeriod, s.endPeriod)}{s.location && ` · ${s.location}`}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}

function TodoSectionMobile({ todos, courseMap, openNew, openEdit }: { todos: any[] | undefined; courseMap: Map<number, any>; openNew: () => void; openEdit: (t: Todo) => void }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase">今日待办</h2>
        <button onClick={openNew}
          className="h-7 px-2.5 rounded-btn text-[12px] text-[var(--accent)] font-medium hover:bg-[var(--accent-soft)] transition-colors flex items-center gap-1">
          <Plus size={14} /> 新建
        </button>
      </div>
      {(!todos || todos.length === 0) ? (
        <div className="rounded-card bg-surface-2 p-6 text-center">
          <p className="text-[14px] text-[var(--text-muted)]">今天没有待办，点右上角新建一条</p>
        </div>
      ) : (
        <div className="rounded-card bg-surface border border-[var(--border)] divide-y divide-[var(--border)]">
          {todos.map((t) => (
            <TodoItem key={t.id} todo={t}
              course={t.courseId ? courseMap.get(t.courseId) : undefined}
              onEdit={() => openEdit(t)} />
          ))}
        </div>
      )}
    </section>
  )
}

// ========== 桌面端布局（2 列网格）==========

interface TodayDesktopProps {
  courseMap: Map<number, any>
  todaySessions: any[]
  todos: any[] | undefined
  doneCount: number
  totalCount: number
  progress: number
  greeting: string
  today: string
  openNew: () => void
  openEdit: (t: Todo) => void
  editorMode: TodoEditorMode
  closeEditor: () => void
  focusStats: { count: number; minutes: number }
}

function TodayDesktop({
  courseMap, todaySessions, todos, doneCount, totalCount, progress, greeting, today,
  openNew, openEdit, editorMode, closeEditor, focusStats,
}: TodayDesktopProps) {
  const R = 36
  const C = 2 * Math.PI * R
  const strokeDashoffset = C - (progress / 100) * C
  const editorOpen = editorMode !== null
  const editTarget = editorMode?.kind === 'edit' ? editorMode.target : undefined

  return (
    <>
      <div className="space-y-5">
        {/* 顶部：问候 + 大号进度环（进度只在环里出现一次，不再重复文案） */}
        <div className="flex items-center gap-6">
          <div className="flex-1 min-w-0">
            <div className="text-[13px] text-[var(--text-muted)]">{formatDateLabel(today)}</div>
            <h1 className="text-[28px] font-bold text-[var(--text)] mt-1">{greeting}</h1>
          </div>
          {totalCount > 0 && (
            <div className="relative w-20 h-20 flex-shrink-0">
              <svg width={80} height={80} className="-rotate-90" role="img"
                aria-label={`今日待办完成进度 ${progress}%，${doneCount} / ${totalCount}`}>
                <circle cx={40} cy={40} r={R} stroke="var(--surface-2)" strokeWidth={6} fill="none" />
                <circle cx={40} cy={40} r={R} stroke="var(--accent)" strokeWidth={6} fill="none"
                  strokeLinecap="round" strokeDasharray={C} strokeDashoffset={strokeDashoffset}
                  className="transition-[stroke-dashoffset] duration-500" />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center text-[18px] font-bold text-[var(--text)] tabular-nums" aria-hidden="true">
                {doneCount}/{totalCount}
              </div>
            </div>
          )}
        </div>

        {/* 三栏：课程 / 待办 / 专注；1280 以下退成两栏，专注卡换行占满 */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-[1fr_1.15fr_0.85fr]">
          <CourseListDesktop todaySessions={todaySessions} courseMap={courseMap} />
          <TodoSectionDesktop todos={todos} courseMap={courseMap} openNew={openNew} openEdit={openEdit} />
          <FocusCard focusStats={focusStats} />
        </div>
      </div>

      <TodoEditor open={editorOpen} onClose={closeEditor} todo={editTarget} defaultDueDate={today} />
    </>
  )
}

function FocusCard({ focusStats }: { focusStats: { count: number; minutes: number } }) {
  return (
    // 两端共用：移动端和宽屏是竖排小卡；1024–1279 桌面退成两栏时卡片会占满整行，改成横排避免按钮拉成一条长条
    <div className="rounded-card bg-surface border border-[var(--border)] p-4 flex flex-col gap-3 lg:col-span-2 lg:flex-row lg:items-center lg:justify-between lg:gap-6 xl:col-span-1 xl:flex-col xl:items-stretch xl:gap-0">
      <div>
        <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase">今日专注</h2>
        <div className="flex items-baseline gap-1.5 tabular-nums mt-3">
          <span className="text-[40px] leading-none font-bold text-[var(--accent)]">{focusStats.minutes}</span>
          <span className="text-[13px] text-[var(--text-muted)]">分钟</span>
          <span className="text-[13px] text-[var(--text-muted)] ml-2">{focusStats.count} 段</span>
        </div>
      </div>
      <div className="lg:w-[200px] lg:shrink-0 xl:mt-auto xl:pt-3 xl:w-auto">
        <Link
          to="/focus"
          className="flex items-center justify-center h-9 rounded-btn bg-[var(--accent-soft)] text-[var(--accent)] text-[13px] font-medium hover:opacity-80 transition-opacity"
        >
          <Timer size={15} className="mr-1.5" aria-hidden="true" />
          开始一段专注
        </Link>
      </div>
    </div>
  )
}

function CourseListDesktop({ todaySessions, courseMap }: { todaySessions: any[]; courseMap: Map<number, any> }) {
  return (
    <div className="rounded-card bg-surface border border-[var(--border)] p-4">
      <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase mb-3">今日课程</h2>
      {todaySessions.length === 0 ? (
        <div className="py-6 text-center text-[13px] text-[var(--text-faint)]">今天没有课</div>
      ) : (
        <div className="space-y-3">
          {todaySessions.map((s) => {
            const course = s.course ?? courseMap.get(s.courseId)
            if (!course) return null
            return (
              <div key={s.id} className="flex items-center gap-3">
                <div className="w-14 flex-shrink-0 text-right pr-2 tabular-nums">
                  <div className="text-[13px] font-semibold text-[var(--text)]">{formatPeriodRange(s.startPeriod, s.endPeriod).split('-')[0]}</div>
                  <div className="text-[11px] text-[var(--text-faint)]">{formatPeriodRange(s.startPeriod, s.endPeriod).split('-')[1]}</div>
                </div>
                <div className="w-1 h-8 rounded-btn flex-shrink-0" style={{ backgroundColor: COURSE_COLORS[course.color] }} />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-[14px]" style={{ color: COURSE_COLORS[course.color] }}>{course.name}</div>
                  <div className="text-[12px] text-[var(--text-muted)] truncate">
                    {s.location} {course.teacher && `· ${course.teacher}`}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

function TodoSectionDesktop({ todos, courseMap, openNew, openEdit }: { todos: any[] | undefined; courseMap: Map<number, any>; openNew: () => void; openEdit: (t: Todo) => void }) {
  return (
    <div className="rounded-card bg-surface border border-[var(--border)] p-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase">今日待办</h2>
        <button onClick={openNew}
          className="h-7 px-2.5 rounded-btn text-[12px] text-[var(--accent)] font-medium hover:bg-[var(--accent-soft)] transition-colors flex items-center gap-1">
          <Plus size={14} /> 新建
        </button>
      </div>
      {(!todos || todos.length === 0) ? (
        <div className="py-8 text-center">
          <p className="text-[14px] text-[var(--text-muted)]">今天没有待办，点右上角新建一条</p>
        </div>
      ) : (
        <div className="space-y-1">
          {todos.map((t) => (
            <TodoItem key={t.id} todo={t}
              course={t.courseId ? courseMap.get(t.courseId) : undefined}
              onEdit={() => openEdit(t)} />
          ))}
        </div>
      )}
    </div>
  )
}

// ========== 共享工具 ==========

function getGreeting(): string {
  const h = new Date().getHours()
  if (h < 6) return '凌晨好'
  if (h < 11) return '早上好'
  if (h < 13) return '中午好'
  if (h < 18) return '下午好'
  if (h < 22) return '晚上好'
  return '夜深了'
}

function formatDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** YYYY-MM-DD → 「12月1日 周一」 */
function formatDateLabel(dateStr: string): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(parseDate(dateStr))
}
