import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../schema'
import type { ReviewPeriod } from '../schema'
import { parseDate } from '../../lib/date'

// ========== 学期 ==========

export function useSemester() {
  return useLiveQuery(() => db.semesters.orderBy('id').last())
}

// ========== 课程 ==========

export function useCourses() {
  return useLiveQuery(() => db.courses.orderBy('name').toArray())
}

export function useCourse(id: number | undefined) {
  return useLiveQuery(() => (id ? db.courses.get(id) : undefined), [id])
}

// ========== 上课时段 ==========

/** 某周（周一起始的7天）的全部时段 */
export function useSessionsByWeek(startDate: string | undefined) {
  return useLiveQuery(async () => {
    if (!startDate) return []
    // MVP 简化：先拉出所有 sessions + 课程，前端过滤
    const [sessions, courses] = await Promise.all([
      db.courseSessions.toArray(),
      db.courses.toArray(),
    ])
    const courseMap = new Map(courses.map((c) => [c.id, c]))
    // 计算当前是第几周
    const semester = await db.semesters.orderBy('id').last()
    if (!semester) return []

    const weekStart = new Date(startDate)
    const semesterStart = new Date(semester.startDate)
    const weekNum = Math.floor(
      (weekStart.getTime() - semesterStart.getTime()) / (7 * 86400000)
    ) + 1

    return sessions
      .map((s) => {
        const course = courseMap.get(s.courseId)
        return {
          ...s,
          // 时段没单独填地点时，回退到课程默认地点
          location: s.location ?? course?.location,
          course,
        }
      })
      .filter((s) => {
        if (!s.course) return false
        // 时段自身设了周次范围就按它过滤；未设置则每周都上
        if (s.weeks && s.weeks.length > 0) return s.weeks.includes(weekNum)
        if (s.course.weekMode === 'byWeeks' && s.weeks && s.weeks.length > 0) {
          return s.weeks.includes(weekNum)
        }
        return true
      })
  }, [startDate])
}

/** 某课程的全部时段 */
export function useSessionsByCourse(courseId: number | undefined) {
  return useLiveQuery(
    () => (courseId ? db.courseSessions.where('courseId').equals(courseId).toArray() : []),
    [courseId]
  )
}

// ========== 待办 ==========

/** 今日聚合：dueDate=today + scope=weekly weekday=today + 逾期未完成 */
export function useTodayTodos(todayStr: string | undefined) {
  return useLiveQuery(async () => {
    if (!todayStr) return []
    const all = await db.todos.toArray()
    return all
      .filter((t) => {
        if (t.done) return false
        // daily：今天或逾期的
        if (t.scope === 'daily' && t.dueDate && t.dueDate <= todayStr) return true
        // course：归属课程的待办，无具体日期
        if (t.scope === 'course') return true
        return false
      })
      .sort((a, b) => {
        // course 待办在前，daily 按日期升序
        if (a.scope !== b.scope) return a.scope === 'course' ? -1 : 1
        const da = a.dueDate ?? '9999'
        const db2 = b.dueDate ?? '9999'
        return da.localeCompare(db2)
      })
  }, [todayStr])
}

/** 全部待办，按完成状态分组 */
export function useAllTodos() {
  return useLiveQuery(async () => {
    const todos = await db.todos.toArray()
    return todos.sort((a, b) => Number(a.done) - Number(b.done))
  })
}

// ========== 番茄钟 ==========

export function useRecentPomodoro(days = 7) {
  return useLiveQuery(async () => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - days)
    const cutoffStr = cutoff.toISOString()
    return db.pomodoroSessions
      .where('startedAt')
      .above(cutoffStr)
      .reverse()
      .toArray()
  }, [days])
}

export function useTodayPomodoro(todayStr: string | undefined) {
  return useLiveQuery(async () => {
    if (!todayStr) return []
    // startedAt 存的是 UTC ISO 字符串，所以边界要用本地零点换算成 ISO 再比较
    const start = parseDate(todayStr)
    const end = new Date(start)
    end.setDate(end.getDate() + 1)
    return db.pomodoroSessions
      .where('startedAt')
      .between(start.toISOString(), end.toISOString())
      .toArray()
  }, [todayStr])
}

// ========== 倒数日 ==========

export function useCountdowns() {
  return useLiveQuery(() => db.countdowns.toArray())
}

// ========== 目标 ==========

export function useGoals() {
  return useLiveQuery(() => db.goals.orderBy('createdAt').toArray(), [])
}

export function useGoalCheckins() {
  return useLiveQuery(() => db.goalCheckins.toArray(), [])
}

// ========== OKR ==========

/** 全部目标，按创建时间正序 */
export function useObjectives() {
  return useLiveQuery(() => db.objectives.orderBy('createdAt').toArray(), [])
}

/** 全部关键结果，页面按 objectiveId 分组 */
export function useKeyResults() {
  return useLiveQuery(() => db.keyResults.toArray(), [])
}

// ========== 日记 ==========

/** 全部日记，按日期倒序 */
export function useDiaries() {
  return useLiveQuery(() => db.diaries.orderBy('date').reverse().toArray(), [])
}

/** 某一天的日记 */
export function useDiaryByDate(date: string | undefined) {
  return useLiveQuery(
    () => (date ? db.diaries.where('date').equals(date).first() : undefined),
    [date]
  )
}

/** 最近 n 天内的日记 */
export function useRecentDiaries(days = 14) {
  return useLiveQuery(async () => {
    const cutoff = new Date()
    cutoff.setDate(cutoff.getDate() - days)
    // diaries.date 存的是 YYYY-MM-DD 字符串，直接字符串比较即可
    const cutoffStr = cutoff.toISOString().slice(0, 10)
    return db.diaries.where('date').aboveOrEqual(cutoffStr).reverse().toArray()
  }, [days])
}

// ========== 周月总结 ==========

/** 某一类总结，按周期起点倒序 */
export function useReviews(period: ReviewPeriod) {
  return useLiveQuery(async () => {
    const list = await db.reviews.where('period').equals(period).toArray()
    return list.sort((a, b) => b.startDate.localeCompare(a.startDate))
  }, [period])
}

/** 某个周期的总结，同一周期最多一篇 */
export function useReviewByRange(period: ReviewPeriod, startDate: string) {
  return useLiveQuery(
    () => db.reviews.where('[period+startDate]').equals([period, startDate]).first(),
    [period, startDate]
  )
}

/** 总结统计需要的数据源，统计逻辑放在 lib/review 里保持可测试 */
export function useReviewSourceData() {
  return useLiveQuery(async () => {
    const [todos, pomodoros, checkins, diaries] = await Promise.all([
      db.todos.toArray(),
      db.pomodoroSessions.toArray(),
      db.goalCheckins.toArray(),
      db.diaries.toArray(),
    ])
    return { todos, pomodoros, checkins, diaries }
  }, [])
}
