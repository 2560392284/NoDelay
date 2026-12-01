import { useState, useEffect, useMemo } from 'react'
import { Plus, Pencil, Clock, MapPin, BookOpen, CalendarRange } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { WeekSwitcher } from '@/components/timetable/WeekSwitcher'
import { CourseEditor } from '@/components/course/CourseEditor'
import { SessionEditor } from '@/components/course/SessionEditor'
import { useSemester, useSessionsByWeek } from '@/db/repositories/queries'
import { getMondayOf, prevWeekMonday, nextWeekMonday, getWeekNumber, formatDate } from '@/lib/date'
import { usePlatform } from '@/hooks/usePlatform'
import TimetableGrid from './TimetableGrid'
import { formatPeriodRange } from '@/lib/periods'
import { COURSE_COLORS } from '@/lib/colors'
import type { Course, CourseSession } from '@/db/schema'

// ========== 编辑器状态联合 ==========
type EditorState =
  | null
  | { kind: 'new-course' }
  | { kind: 'new-session'; presetCourseId?: number; presetLocation?: string }
  | { kind: 'edit-course'; target: Course }
  | { kind: 'edit-session'; target: CourseSession }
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

  const weekNum = useMemo(() => {
    if (!semester) return 1
    return getWeekNumber(semester.startDate, weekMonday)
  }, [semester, weekMonday])

  if (!semester) return <div className="text-center py-12 text-[var(--text-muted)]">正在加载...</div>

  const handleSessionClick = (session: CourseSession, course: Course) => {
    setEditorState({ kind: 'detail', session, course })
  }

  return platform === 'desktop' ? (
    <TimetableDesktop
      weekMonday={weekMonday} sessions={sessions ?? []} weekNum={weekNum}
      totalWeeks={semester.totalWeeks} semesterId={semester.id!}
      onPrev={() => setWeekMonday((w) => prevWeekMonday(w))}
      onNext={() => setWeekMonday((w) => nextWeekMonday(w))}
      onJumpToday={() => setWeekMonday(getMondayOf(new Date()))}
      editorState={editorState} setEditorState={setEditorState}
      onSessionClick={handleSessionClick}
    />
  ) : (
    <TimetableMobile
      weekMonday={weekMonday} sessions={sessions ?? []} weekNum={weekNum}
      totalWeeks={semester.totalWeeks} semesterId={semester.id!}
      onPrev={() => setWeekMonday((w) => prevWeekMonday(w))}
      onNext={() => setWeekMonday((w) => nextWeekMonday(w))}
      onJumpToday={() => setWeekMonday(getMondayOf(new Date()))}
      editorState={editorState} setEditorState={setEditorState}
      onSessionClick={handleSessionClick}
    />
  )
}

// ========== 移动端 ==========

interface Props {
  weekMonday: Date
  sessions: any[]
  weekNum: number
  totalWeeks: number
  semesterId: number
  onPrev: () => void
  onNext: () => void
  onJumpToday: () => void
  editorState: EditorState
  setEditorState: (v: EditorState) => void
  onSessionClick: (session: CourseSession, course: Course) => void
}

function TimetableMobile({ weekMonday, sessions, weekNum, totalWeeks, semesterId,
  onPrev, onNext, onJumpToday, editorState, setEditorState, onSessionClick }: Props) {
  return (
    <div>
      <WeekSwitcher weekNum={weekNum} semesterTotalWeeks={totalWeeks}
        onPrev={onPrev} onNext={onNext} onJumpToToday={onJumpToday} />
      <TimetableGrid weekMonday={weekMonday} sessions={sessions} onSessionClick={onSessionClick} />
      <div className="flex gap-2 mt-6">
        <button onClick={() => setEditorState({ kind: 'new-course' })}
          className="flex-1 h-11 rounded-btn bg-[var(--surface-2)] text-[var(--text)] font-medium hover:opacity-90 flex items-center justify-center gap-2">
          <Plus size={18} /> 新建课程
        </button>
        <button onClick={() => setEditorState({ kind: 'new-session' })}
          className="flex-1 h-11 rounded-btn bg-[var(--accent)] text-[var(--surface)] font-medium hover:opacity-90 flex items-center justify-center gap-2">
          <Plus size={18} /> 添加时段
        </button>
      </div>

      <EditorStack editorState={editorState} setEditorState={setEditorState} semesterId={semesterId} totalWeeks={totalWeeks} />
    </div>
  )
}

// ========== 桌面端 ==========

function TimetableDesktop({ weekMonday, sessions, weekNum, totalWeeks, semesterId,
  onPrev, onNext, onJumpToday, editorState, setEditorState, onSessionClick }: Props) {
  return (
    <div className="space-y-4">
      <WeekSwitcher weekNum={weekNum} semesterTotalWeeks={totalWeeks}
        onPrev={onPrev} onNext={onNext} onJumpToToday={onJumpToday} />
      <div className="flex gap-6 items-start">
        {/* 主网格 */}
        <div className="flex-1 min-w-0">
          <TimetableGrid weekMonday={weekMonday} sessions={sessions} isDesktop onSessionClick={onSessionClick} />
          <div className="flex gap-2 mt-5">
            <button onClick={() => setEditorState({ kind: 'new-course' })}
              className="h-10 px-4 rounded-btn bg-[var(--surface-2)] text-[var(--text)] font-medium hover:opacity-90 flex items-center gap-2">
              <Plus size={16} /> 新建课程
            </button>
            <button onClick={() => setEditorState({ kind: 'new-session' })}
              className="h-10 px-4 rounded-btn bg-[var(--accent)] text-[var(--surface)] font-medium hover:opacity-90 flex items-center gap-2">
              <Plus size={16} /> 添加时段
            </button>
          </div>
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
      {/* 新建/编辑 课程 */}
      <CourseEditor
        open={editorState?.kind === 'new-course' || editorState?.kind === 'edit-course'}
        onClose={() => setEditorState(null)}
        semesterId={semesterId}
        editTarget={editorState?.kind === 'edit-course' ? editorState.target : null}
        onSaved={(c) => {
          // 新建成功 → 跳到新建时段并预选新课程（含默认地点）；编辑成功 → 关闭
          if (editorState?.kind === 'new-course') {
            setEditorState({ kind: 'new-session', presetCourseId: c.id, presetLocation: c.location })
          } else {
            setEditorState(null)
          }
        }}
      />

      {/* 新建/编辑 时段 */}
      <SessionEditor
        open={editorState?.kind === 'new-session' || editorState?.kind === 'edit-session'}
        onClose={() => setEditorState(null)}
        editTarget={editorState?.kind === 'edit-session' ? editorState.target : null}
        presetCourseId={editorState?.kind === 'new-session' ? editorState.presetCourseId : undefined}
        presetLocation={editorState?.kind === 'new-session' ? editorState.presetLocation : undefined}
        totalWeeks={totalWeeks}
        onSaved={() => setEditorState(null)}
        onJumpCreateCourse={() => setEditorState({ kind: 'new-course' })}
      />

      {/* 详情弹窗（点击课程块打开） */}
      {detailCtx && (
        <Sheet open={detailOpen} onClose={() => setEditorState(null)} title="课程详情">
          <DetailContent
            session={detailCtx.session}
            course={detailCtx.course}
            onEditCourse={() => setEditorState({ kind: 'edit-course', target: detailCtx.course })}
            onEditSession={() => setEditorState({ kind: 'edit-session', target: detailCtx.session })}
            onClose={() => setEditorState(null)}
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
  onEditSession: () => void
  onClose: () => void
}

function DetailContent({ session, course, onEditCourse, onEditSession }: DetailProps) {
  const color = COURSE_COLORS[course.color] ?? COURSE_COLORS.moss
  const weekDayNames = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日']

  return (
    <div className="space-y-4">
      {/* 课程名 + 颜色条 */}
      <div className="flex items-center gap-3 rounded-card bg-[var(--surface-2)] p-3">
        <div className="w-1.5 h-10 rounded-btn flex-shrink-0" style={{ backgroundColor: color }} />
        <div className="flex-1 min-w-0">
          <div className="text-[16px] font-bold truncate" style={{ color }}>{course.name}</div>
          {course.teacher && (
            <div className="text-[12px] text-[var(--text-muted)] mt-0.5">{course.teacher}</div>
          )}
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
        {session.location && (
          <div className="flex items-center gap-3 text-[13px]">
            <MapPin size={16} className="text-[var(--text-faint)] flex-shrink-0" />
            <span className="text-[var(--text-muted)] w-12">教室</span>
            <span className="font-medium text-[var(--text)] truncate">{session.location}</span>
          </div>
        )}
      </div>

      {/* 操作按钮 */}
      <div className="space-y-2 pt-1">
        <Button onClick={onEditCourse} className="w-full" variant="secondary">
          <BookOpen size={16} /> 修改课程信息
        </Button>
        <Button onClick={onEditSession} className="w-full">
          <Pencil size={16} /> 修改时段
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
                  <div className="text-[14px] font-semibold truncate" style={{ color }}>{s.course?.name ?? '未知'}</div>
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
