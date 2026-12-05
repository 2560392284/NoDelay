import { useState, useEffect, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { Clock, MapPin, BookOpen, CalendarRange, ChevronLeft, ChevronRight, Settings2, Upload, User } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { CourseEditor } from '@/components/course/CourseEditor'
import { TimetableSettings } from '@/components/timetable/TimetableSettings'
import { useSemester, useSessionsByWeek } from '@/db/repositories/queries'
import { getMondayOf, prevWeekMonday, nextWeekMonday, getWeekNumber, formatDate } from '@/lib/date'
import { usePlatform } from '@/hooks/usePlatform'
import TimetableGrid from './TimetableGrid'
import { formatPeriodRange } from '@/lib/periods'
import { COURSE_COLORS } from '@/lib/colors'
import type { Course, CourseSession, Semester } from '@/db/schema'

// ========== 编辑器状态联合 ==========
// ========== 编辑器状态联合 ==========

/** 从课表空白格进入新建时，用该格的时间预填编辑器 */
interface NewCoursePreset {
  dayOfWeek: number
  startPeriod: number
  endPeriod: number
}

type EditorState =
  | null
  | { kind: 'new-course'; preset?: NewCoursePreset }
  | { kind: 'edit-course'; target: Course }
  | { kind: 'detail'; session: CourseSession; course: Course }

export default function Timetable() {
  const platform = usePlatform()
  const semester = useSemester()
  const [weekMonday, setWeekMonday] = useState<Date>(() => getMondayOf(new Date()))
  const [editorState, setEditorState] = useState<EditorState>(null)

  useEffect(() => {
    if (semester) setWeekMonday(getMondayOf(new Date()))
  }, [semester?.id])

  const weekStartStr = formatDate(weekMonday)
  const sessions = useSessionsByWeek(weekStartStr)

  // 当前是否停在包含今天的这一周
  const isCurrentWeek = weekMonday.getTime() === getMondayOf(new Date()).getTime()

  const weekNum = useMemo(() => {
    if (!semester) return 1
    return getWeekNumber(semester.startDate, weekMonday)
  }, [semester, weekMonday])

  if (!semester) return <div className="text-center py-12 text-[var(--text-muted)]">正在加载...</div>

  const handleSessionClick = (session: CourseSession, course: Course) => {
    setEditorState({ kind: 'detail', session, course })
  }

  // 点空白格：把该格的星期和节次带进新建课程编辑器
  const handleEmptySlotClick = (dayOfWeek: number, period: number) => {
    setEditorState({
      kind: 'new-course',
      preset: { dayOfWeek, startPeriod: period, endPeriod: period },
    })
  }

  return platform === 'desktop' ? (
    <TimetableDesktop
      weekMonday={weekMonday} sessions={sessions ?? []} weekNum={weekNum}
      semester={semester}
      isCurrentWeek={isCurrentWeek}
      totalWeeks={semester.totalWeeks} semesterId={semester.id!}
      onPrev={() => setWeekMonday((w) => prevWeekMonday(w))}
      onNext={() => setWeekMonday((w) => nextWeekMonday(w))}
      onJumpToday={() => setWeekMonday(getMondayOf(new Date()))}
      editorState={editorState} setEditorState={setEditorState}
      onSessionClick={handleSessionClick}
      onEmptySlotClick={handleEmptySlotClick}
    />
  ) : (
    <TimetableMobile
      weekMonday={weekMonday} sessions={sessions ?? []} weekNum={weekNum}
      semester={semester}
      isCurrentWeek={isCurrentWeek}
      totalWeeks={semester.totalWeeks} semesterId={semester.id!}
      onPrev={() => setWeekMonday((w) => prevWeekMonday(w))}
      onNext={() => setWeekMonday((w) => nextWeekMonday(w))}
      onJumpToday={() => setWeekMonday(getMondayOf(new Date()))}
      editorState={editorState} setEditorState={setEditorState}
      onSessionClick={handleSessionClick}
      onEmptySlotClick={handleEmptySlotClick}
    />
  )
}

// ========== 移动端 ==========

interface Props {
  weekMonday: Date
  sessions: any[]
  weekNum: number
  semester: Semester
  isCurrentWeek: boolean
  totalWeeks: number
  semesterId: number
  onPrev: () => void
  onNext: () => void
  onJumpToday: () => void
  editorState: EditorState
  setEditorState: (v: EditorState) => void
  onSessionClick: (session: CourseSession, course: Course) => void
  onEmptySlotClick: (dayOfWeek: number, period: number) => void
}

// ========== 顶部栏 ==========

function TimetableHeader({ semester, weekNum, isCurrentWeek, onPrev, onNext, onJumpToday }: {
  semester: Semester
  weekNum: number
  isCurrentWeek: boolean
  onPrev: () => void
  onNext: () => void
  onJumpToday: () => void
}) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const totalWeeks = semester.totalWeeks

  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <div className="flex items-baseline gap-2 min-w-0">
        <h1 className="text-[17px] lg:text-[20px] font-bold text-[var(--text)] truncate">{semester.name}</h1>
        <button
          type="button"
          onClick={onJumpToday}
          title="回到本周"
          className="shrink-0 text-[13px] font-medium text-[var(--text-muted)] hover:text-[var(--accent)] tabular-nums transition-colors"
        >
          第 {weekNum} 周
        </button>
        {!isCurrentWeek && (
          <button
            type="button"
            onClick={onJumpToday}
            className="shrink-0 h-6 px-2 rounded-tag bg-[var(--accent-soft)] text-[12px] font-medium text-[var(--accent)] hover:opacity-80 transition-opacity"
          >
            今天
          </button>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onPrev}
          disabled={weekNum <= 1}
          aria-label="上一周"
          className="w-10 h-10 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-30 transition-colors"
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={weekNum >= totalWeeks}
          aria-label="下一周"
          className="w-10 h-10 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-30 transition-colors"
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>

        {/* 导入课表：从文本或截图批量录入 */}
        <Link
          to="/import"
          aria-label="导入课表"
          title="导入课表"
          className="w-10 h-10 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
        >
          <Upload size={18} aria-hidden="true" />
        </Link>

        {/* 编辑课表：弹窗锚定在这个按钮下方 */}
        <div className="relative">
          <button
            type="button"
            data-edit-timetable-trigger
            onClick={() => setSettingsOpen((v) => !v)}
            aria-label="编辑课表"
            aria-expanded={settingsOpen}
            title="编辑课表"
            className="w-10 h-10 rounded-full bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] transition-colors"
          >
            <Settings2 size={18} aria-hidden="true" />
          </button>
          <TimetableSettings
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            semester={semester}
          />
        </div>
      </div>
    </div>
  )
}

function TimetableMobile({ weekMonday, sessions, weekNum, semester, isCurrentWeek, totalWeeks, semesterId,
  onPrev, onNext, onJumpToday, editorState, setEditorState, onSessionClick, onEmptySlotClick }: Props) {
  return (
    <div>
      <TimetableHeader
        semester={semester}
        weekNum={weekNum}
        isCurrentWeek={isCurrentWeek}
        onPrev={onPrev}
        onNext={onNext}
        onJumpToday={onJumpToday}
      />
      <TimetableGrid weekMonday={weekMonday} sessions={sessions} onSessionClick={onSessionClick} onEmptySlotClick={onEmptySlotClick} />

      <EditorStack editorState={editorState} setEditorState={setEditorState} semesterId={semesterId} totalWeeks={totalWeeks} />
    </div>
  )
}

// ========== 桌面端 ==========

function TimetableDesktop({ weekMonday, sessions, weekNum, semester, isCurrentWeek, totalWeeks, semesterId,
  onPrev, onNext, onJumpToday, editorState, setEditorState, onSessionClick, onEmptySlotClick }: Props) {
  return (
    <div className="space-y-4">
      <TimetableHeader
        semester={semester}
        weekNum={weekNum}
        isCurrentWeek={isCurrentWeek}
        onPrev={onPrev}
        onNext={onNext}
        onJumpToday={onJumpToday}
      />
      <div className="flex gap-6 items-start">
        {/* 主网格 */}
        <div className="flex-1 min-w-0">
          <TimetableGrid weekMonday={weekMonday} sessions={sessions} isDesktop onSessionClick={onSessionClick} onEmptySlotClick={onEmptySlotClick} />
        </div>
        {/* 右侧今日面板 */}
        <TodayPanel sessions={sessions} />
      </div>

      <EditorStack editorState={editorState} setEditorState={setEditorState} semesterId={semesterId} totalWeeks={totalWeeks} />
    </div>
  )
}

// ========== 编辑器栈（同时最多一个打开） ==========

interface StackProps {
  editorState: EditorState
  setEditorState: (v: EditorState) => void
  semesterId: number
  totalWeeks: number
}

function EditorStack({ editorState, setEditorState, semesterId, totalWeeks }: StackProps) {
  // 详情弹窗
  const detailOpen = editorState?.kind === 'detail'
  const detailCtx = detailOpen ? editorState : null

  return (
    <>
      {/* 新建/编辑 课程（含该课程的全部时间段） */}
      <CourseEditor
        open={editorState?.kind === 'new-course' || editorState?.kind === 'edit-course'}
        onClose={() => setEditorState(null)}
        semesterId={semesterId}
        totalWeeks={totalWeeks}
        editTarget={editorState?.kind === 'edit-course' ? editorState.target : null}
        preset={editorState?.kind === 'new-course' ? editorState.preset : undefined}
      />

      {/* 详情弹窗（点击课程块打开） */}
      {detailCtx && (
        <Sheet open={detailOpen} onClose={() => setEditorState(null)} title="课程详情">
          <DetailContent
            session={detailCtx.session}
            course={detailCtx.course}
            onEditCourse={() => setEditorState({ kind: 'edit-course', target: detailCtx.course })}
          />
        </Sheet>
      )}
    </>
  )
}

// 详情弹窗内容
interface DetailProps {
  session: CourseSession
  course: Course
  onEditCourse: () => void
}

function DetailContent({ session, course, onEditCourse }: DetailProps) {
  const color = COURSE_COLORS[course.color] ?? COURSE_COLORS.moss
  const weekDayNames = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日']
  // 教师与地点属于时段，旧数据回退到课程级
  const teacher = session.teacher ?? course.teacher
  const location = session.location ?? course.location

  return (
    <div className="space-y-4">
      {/* 课程名 + 颜色条 */}
      <div className="flex items-center gap-3 rounded-card bg-[var(--surface-2)] p-3">
        <div className="w-1.5 h-10 rounded-btn flex-shrink-0" style={{ backgroundColor: color }} />
        <div className="flex-1 min-w-0">
          <div className="text-[16px] font-bold truncate text-[var(--text)]">{course.name}</div>
        </div>
      </div>

      {/* 时段信息 */}
      <div className="rounded-card bg-surface border border-[var(--border)] p-4 space-y-3">
        <div className="flex items-center gap-3 text-[13px]">
          <Clock size={16} className="text-[var(--text-faint)] flex-shrink-0" />
          <span className="text-[var(--text-muted)] w-12">星期</span>
          <span className="font-medium text-[var(--text)]">{weekDayNames[session.dayOfWeek]}</span>
        </div>
        <div className="flex items-center gap-3 text-[13px]">
          <Clock size={16} className="text-[var(--text-faint)] flex-shrink-0" aria-hidden="true" />
          <span className="text-[var(--text-muted)] w-12">节次</span>
          <span className="font-medium text-[var(--text)] tabular-nums">{formatPeriodRange(session.startPeriod, session.endPeriod)}</span>
        </div>
        {session.weeks && session.weeks.length > 0 && (
          <div className="flex items-center gap-3 text-[13px]">
            <CalendarRange size={16} className="text-[var(--text-faint)] flex-shrink-0" aria-hidden="true" />
            <span className="text-[var(--text-muted)] w-12">周次</span>
            <span className="font-medium text-[var(--text)] tabular-nums">
              第 {session.weeks[0]}–{session.weeks[session.weeks.length - 1]} 周
            </span>
          </div>
        )}
        {teacher && (
          <div className="flex items-center gap-3 text-[13px]">
            <User size={16} className="text-[var(--text-faint)] flex-shrink-0" aria-hidden="true" />
            <span className="text-[var(--text-muted)] w-12">教师</span>
            <span className="font-medium text-[var(--text)] truncate">{teacher}</span>
          </div>
        )}
        {location && (
          <div className="flex items-center gap-3 text-[13px]">
            <MapPin size={16} className="text-[var(--text-faint)] flex-shrink-0" aria-hidden="true" />
            <span className="text-[var(--text-muted)] w-12">教室</span>
            <span className="font-medium text-[var(--text)] truncate">{location}</span>
          </div>
        )}
      </div>

      {/* 操作按钮 */}
      <div className="pt-1">
        <Button onClick={onEditCourse} className="w-full" variant="secondary">
          <BookOpen size={16} /> 修改课程与时间
        </Button>
      </div>
    </div>
  )
}

// ========== 右侧今日面板（桌面端） ==========

function TodayPanel({ sessions }: { sessions: any[] }) {
  const dayOfWeek = new Date().getDay() || 7
  const todaySessions = sessions.filter((s) => s.dayOfWeek === dayOfWeek)
  const sorted = [...todaySessions].sort((a, b) => a.startPeriod - b.startPeriod)

  return (
    <div className="hidden xl:block w-[220px] flex-shrink-0 rounded-card bg-surface border border-[var(--border)] p-4">
      <h3 className="text-[13px] font-semibold text-[var(--text-muted)] uppercase tracking-[0.04em] mb-3">今日课程</h3>
      {sorted.length === 0 ? (
        <div className="text-[13px] text-[var(--text-faint)] text-center py-4">今天没有课</div>
      ) : (
        <div className="space-y-3">
          {sorted.map((s, idx) => {
            const color = COURSE_COLORS[s.course?.color ?? 'moss']
            return (
              <div key={s.id ?? idx} className="flex items-start gap-2">
                <div className="w-1 h-8 rounded-btn flex-shrink-0 mt-0.5" style={{ backgroundColor: color }} />
                <div className="flex-1 min-w-0">
                  <div className="text-[14px] font-semibold truncate text-[var(--text)]">{s.course?.name ?? '未知'}</div>
                  <div className="text-[12px] text-[var(--text-muted)] tabular-nums">{formatPeriodRange(s.startPeriod, s.endPeriod)}</div>
                  {s.location && <div className="text-[11px] text-[var(--text-faint)] truncate">{s.location}</div>}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
