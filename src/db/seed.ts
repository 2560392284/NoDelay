import { db } from './schema'

const SAMPLE_SEED_DISABLED_KEY = 'nodelay.sampleSeedDisabled'

export function disableSampleSeed() {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(SAMPLE_SEED_DISABLED_KEY, 'true')
  }
}

/**
 * 首次启动（数据库为空时）填充示例数据
 * 幂等：有数据就跳过
 */
export async function seedIfEmpty() {
  if (typeof localStorage !== 'undefined' && localStorage.getItem(SAMPLE_SEED_DISABLED_KEY) === 'true') return

  const semesterCount = await db.semesters.count()
  if (semesterCount > 0) return

  const now = new Date().toISOString()

  // 找本周一
  const today = new Date()
  const day = today.getDay() // 0=周日, 1=周一
  const diffToMonday = day === 0 ? -6 : 1 - day
  const monday = new Date(today)
  monday.setDate(today.getDate() + diffToMonday)
  const startDate = monday.toISOString().slice(0, 10)

  // 创建默认学期
  const semesterId = await db.semesters.add({
    isSample: true,
    name: '2026年春季学期',
    startDate,
    totalWeeks: 20,
    createdAt: now,
    updatedAt: now,
  })

  // 3 门示例课程
  const courseIds: number[] = []
  const sampleCourses = [
    { name: '高等数学', teacher: '王老师', color: 'moss' },
    { name: '大学英语', teacher: '李老师', color: 'fog' },
    { name: '数据结构', teacher: '张老师', color: 'clay' },
  ]

  for (const c of sampleCourses) {
    const id = await db.courses.add({
      isSample: true,
      semesterId,
      name: c.name,
      teacher: c.teacher,
      color: c.color,
      weekMode: 'everyWeek',
      createdAt: now,
      updatedAt: now,
    })
    courseIds.push(id)
  }

  // 示例上课时段
  const sessions = [
    { courseIdx: 0, dayOfWeek: 1, startPeriod: 1, endPeriod: 2, location: '教A-301' },
    { courseIdx: 1, dayOfWeek: 2, startPeriod: 3, endPeriod: 4, location: '教B-205' },
    { courseIdx: 2, dayOfWeek: 3, startPeriod: 5, endPeriod: 6, location: '实验楼-102' },
    { courseIdx: 0, dayOfWeek: 4, startPeriod: 1, endPeriod: 2, location: '教A-301' },
    { courseIdx: 2, dayOfWeek: 5, startPeriod: 3, endPeriod: 4, location: '实验楼-102' },
  ]

  for (const s of sessions) {
    await db.courseSessions.add({
      courseId: courseIds[s.courseIdx],
      dayOfWeek: s.dayOfWeek,
      startPeriod: s.startPeriod,
      endPeriod: s.endPeriod,
      location: s.location,
      createdAt: now,
      updatedAt: now,
    })
  }

  // 示例待办
  const todayStr = today.toISOString().slice(0, 10)

  await db.todos.bulkAdd([
    {
      isSample: true,
      courseId: courseIds[0],
      title: '完成第3章习题',
      scope: 'course',
      priority: 1,
      done: false,
      createdAt: now,
      updatedAt: now,
    },
    {
      isSample: true,
      title: '背英语单词 50 个',
      scope: 'daily',
      dueDate: todayStr,
      priority: 0,
      done: false,
      createdAt: now,
      updatedAt: now,
    },
  ])

  console.log('[seed] 示例数据已创建')
}
