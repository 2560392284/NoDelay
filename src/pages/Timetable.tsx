import { useState, useEffect, useMemo } from 'react'
import { Plus } from 'lucide-react'
import { WeekSwitcher } from '@/components/timetable/WeekSwitcher'
import { CourseEditor } from '@/components/course/CourseEditor'
import { SessionEditor } from '@/components/course/SessionEditor'
import { useSemester, useSessionsByWeek } from '@/db/repositories/queries'
import { getMondayOf, prevWeekMonday, nextWeekMonday, getWeekNumber, formatDate } from '@/lib/date'
import { usePlatform } from '@/hooks/usePlatform'
import TimetableGrid from './TimetableGrid'

export default function Timetable() {
  const platform = usePlatform()
  const semester = useSemester()
  const [weekMonday, setWeekMonday] = useState<Date>(() => getMondayOf(new Date()))
  const [courseEditorOpen, setCourseEditorOpen] = useState(false)
  const [sessionEditorOpen, setSessionEditorOpen] = useState(false)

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

  return platform === 'desktop' ? (
    <TimetableDesktop
      weekMonday={weekMonday} sessions={sessions ?? []} weekNum={weekNum}
      totalWeeks={semester.totalWeeks} semesterId={semester.id!}
      onPrev={() => setWeekMonday((w) => prevWeekMonday(w))}
      onNext={() => setWeekMonday((w) => nextWeekMonday(w))}
      onJumpToday={() => setWeekMonday(getMondayOf(new Date()))}
      courseEditorOpen={courseEditorOpen} setCourseEditorOpen={setCourseEditorOpen}
      sessionEditorOpen={sessionEditorOpen} setSessionEditorOpen={setSessionEditorOpen}
    />
  ) : (
    <TimetableMobile
      weekMonday={weekMonday} sessions={sessions ?? []} weekNum={weekNum}
      totalWeeks={semester.totalWeeks} semesterId={semester.id!}
      onPrev={() => setWeekMonday((w) => prevWeekMonday(w))}
      onNext={() => setWeekMonday((w) => nextWeekMonday(w))}
      onJumpToday={() => setWeekMonday(getMondayOf(new Date()))}
      courseEditorOpen={courseEditorOpen} setCourseEditorOpen={setCourseEditorOpen}
      sessionEditorOpen={sessionEditorOpen} setSessionEditorOpen={setSessionEditorOpen}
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
  courseEditorOpen: boolean
  setCourseEditorOpen: (v: boolean) => void
  sessionEditorOpen: boolean
  setSessionEditorOpen: (v: boolean) => void
}

function TimetableMobile({ weekMonday, sessions, weekNum, totalWeeks, semesterId,
  onPrev, onNext, onJumpToday, courseEditorOpen, setCourseEditorOpen, sessionEditorOpen, setSessionEditorOpen }: Props) {
  return (
    <div>
      <WeekSwitcher weekNum={weekNum} semesterTotalWeeks={totalWeeks}
        onPrev={onPrev} onNext={onNext} onJumpToToday={onJumpToday} />
      <TimetableGrid weekMonday={weekMonday} sessions={sessions} />
      <div className="flex gap-2 mt-6">
        <button onClick={() => setCourseEditorOpen(true)}
          className="flex-1 h-11 rounded-btn bg-[var(--surface-2)] text-[var(--text)] font-medium hover:opacity-90 flex items-center justify-center gap-2">
          <Plus size={18} /> 新建课程
        </button>
        <button onClick={() => setSessionEditorOpen(true)}
          className="flex-1 h-11 rounded-btn bg-[var(--accent)] text-[var(--surface)] font-medium hover:opacity-90 flex items-center justify-center gap-2">
          <Plus size={18} /> 添加时段
        </button>
      </div>
      <CourseEditor open={courseEditorOpen} onClose={() => setCourseEditorOpen(false)} semesterId={semesterId} />
      <SessionEditor open={sessionEditorOpen} onClose={() => setSessionEditorOpen(false)} />
    </div>
  )
}

// ========== 桌面端 ==========

function TimetableDesktop({ weekMonday, sessions, weekNum, totalWeeks, semesterId,
  onPrev, onNext, onJumpToday, courseEditorOpen, setCourseEditorOpen, sessionEditorOpen, setSessionEditorOpen }: Props) {
  return (
    <div className="space-y-4">
      <WeekSwitcher weekNum={weekNum} semesterTotalWeeks={totalWeeks}
        onPrev={onPrev} onNext={onNext} onJumpToToday={onJumpToday} />
      <div className="flex gap-6 items-start">
        {/* 主网格 */}
        <div className="flex-1 min-w-0">
          <TimetableGrid weekMonday={weekMonday} sessions={sessions} isDesktop />
          <div className="flex gap-2 mt-5">
            <button onClick={() => setCourseEditorOpen(true)}
              className="h-10 px-4 rounded-btn bg-[var(--surface-2)] text-[var(--text)] font-medium hover:opacity-90 flex items-center gap-2">
              <Plus size={16} /> 新建课程
            </button>
            <button onClick={() => setSessionEditorOpen(true)}
              className="h-10 px-4 rounded-btn bg-[var(--accent)] text-[var(--surface)] font-medium hover:opacity-90 flex items-center gap-2">
              <Plus size={16} /> 添加时段
            </button>
          </div>
        </div>
        {/* 右侧今日面板 */}
        <TodayPanel sessions={sessions} />
      </div>
      <CourseEditor open={courseEditorOpen} onClose={() => setCourseEditorOpen(false)} semesterId={semesterId} />
      <SessionEditor open={sessionEditorOpen} onClose={() => setSessionEditorOpen(false)} />
    </div>
  )
}

import { formatPeriodRange } from '@/lib/periods'
import { COURSE_COLORS } from '@/lib/colors'

function TodayPanel({ sessions }: { sessions: any[] }) {
  const dayOfWeek = new Date().getDay() || 7
  const todaySessions = sessions.filter((s) => s.dayOfWeek === dayOfWeek)
  const sorted = [...todaySessions].sort((a, b) => a.startPeriod - b.startPeriod)

  return (
    <div className="w-[240px] flex-shrink-0 rounded-card bg-surface border border-[var(--border)] p-4">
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
