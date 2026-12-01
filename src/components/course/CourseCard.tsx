import { courseFill } from '@/lib/colors'
import type { Course, CourseSession } from '@/db/schema'

interface CourseCardProps {
  session: CourseSession
  course: Course
  onClick?: () => void
  /** 今天列高亮：用主题的 today 色描边 */
  highlight?: boolean
}

/**
 * 课表里的课程块
 * 实色底 + 白色文字，信息量随块高自适应：
 *   1 节只显示课名，2 节加教室和教师
 * 教师与地点优先取当前时段的设置，旧数据回退到课程级
 */
export function CourseCard({ session, course, onClick, highlight }: CourseCardProps) {
  const bg = courseFill(course.color)
  const span = session.endPeriod - session.startPeriod + 1
  const location = session.location ?? course.location
  const teacher = session.teacher ?? course.teacher

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full h-full text-left rounded-block px-1.5 py-1.5 border border-white/10 overflow-hidden transition-opacity hover:opacity-90 active:scale-[0.98]"
      style={{
        backgroundColor: bg,
        boxShadow: highlight ? '0 0 0 2px var(--today)' : undefined,
      }}
    >
      <div className="text-[12px] font-semibold leading-[1.2] break-words text-white">
        {course.name}
      </div>
      {span >= 2 && location && (
        <div className="text-[10px] leading-[1.3] mt-0.5 break-words text-white/75">
          {location}
        </div>
      )}
      {span >= 2 && teacher && (
        <div className="text-[10px] leading-[1.3] mt-0.5 break-words text-white/60">
          {teacher}
        </div>
      )}
    </button>
  )
}
