import { formatPeriodRange } from '@/lib/periods'
import { COURSE_COLORS } from '@/lib/colors'
import type { Course, CourseSession } from '@/db/schema'

interface CourseCardProps {
  session: CourseSession
  course: Course
  onClick?: () => void
  /** 是否今天所在列（整列高亮） */
  isToday?: boolean
}

/**
 * 网格里的课程块
 * 颜色应用：底色 12% 不透明 + 左侧 3px 实色条
 */
export function CourseCard({ session, course, onClick }: CourseCardProps) {
  const color = COURSE_COLORS[course.color] ?? COURSE_COLORS.moss
  const timeText = formatPeriodRange(session.startPeriod, session.endPeriod)
  const span = session.endPeriod - session.startPeriod + 1

  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-block p-2 border border-transparent hover:opacity-95 transition-opacity active:scale-[0.98]"
      style={{
        backgroundColor: `${color}1f`, // 12% ≈ 31/256
        borderLeft: `3px solid ${color}`,
        gridRow: `${session.startPeriod} / span ${span}`,
      }}
    >
      <div
        className="text-[13px] font-semibold leading-tight truncate"
        style={{ color }}
      >
        {course.name}
      </div>
      <div className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
        {timeText}
      </div>
      {session.location && (
        <div className="text-[11px] text-[var(--text-faint)] mt-0.5 truncate">
          {session.location}
        </div>
      )}
    </button>
  )
}
