import { formatPeriodRange } from '@/lib/periods'
import { COURSE_COLORS } from '@/lib/colors'
import type { Course, CourseSession } from '@/db/schema'

interface CourseCardProps {
  session: CourseSession
  course: Course
  onClick?: () => void
}

/**
 * 网格里的课程块
 * 颜色应用：底色 12% 不透明 + 左侧 3px 实色条
 * 信息量随时长自适应：单节只显示课名，两节及以上显示课名 + 时间 + 地点
 */
export function CourseCard({ session, course, onClick }: CourseCardProps) {
  const color = COURSE_COLORS[course.color] ?? COURSE_COLORS.moss
  const timeText = formatPeriodRange(session.startPeriod, session.endPeriod)
  const span = session.endPeriod - session.startPeriod + 1

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-full text-left rounded-block px-1.5 py-1 border border-transparent overflow-hidden hover:opacity-95 transition-opacity active:scale-[0.98]"
      style={{
        backgroundColor: `${color}1f`, // 12% ≈ 31/256
        borderLeft: `3px solid ${color}`,
      }}
    >
      <div
        className="text-[12px] font-semibold leading-[1.25] break-words"
        style={{ color }}
      >
        {course.name}
      </div>
      {span >= 2 && (
        <div className="text-[10px] text-[var(--text-muted)] mt-0.5 tabular-nums truncate">
          {timeText}
        </div>
      )}
      {span >= 2 && session.location && (
        <div className="text-[10px] text-[var(--text-faint)] truncate">
          {session.location}
        </div>
      )}
    </button>
  )
}
