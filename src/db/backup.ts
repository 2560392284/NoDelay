import { db } from './schema'
import { disableSampleSeed } from './seed'
import type { Countdown, Course, CourseSession, Diary, Goal, GoalCheckin, KeyResult, Objective, PomodoroSession, Review, Semester, Todo } from './schema'

interface BackupData {
  semesters: Semester[]
  courses: Course[]
  courseSessions: CourseSession[]
  todos: Todo[]
  pomodoroSessions: PomodoroSession[]
  countdowns: Countdown[]
  goals: Goal[]
  goalCheckins: GoalCheckin[]
  objectives: Objective[]
  keyResults: KeyResult[]
  diaries: Diary[]
  reviews: Review[]
}

type FieldType = 'number' | 'string' | 'boolean' | 'number[]'

const requiredFields: Record<keyof BackupData, Record<string, FieldType>> = {
  semesters: { id: 'number', name: 'string', startDate: 'string', totalWeeks: 'number', createdAt: 'string', updatedAt: 'string' },
  courses: { id: 'number', semesterId: 'number', name: 'string', color: 'string', weekMode: 'string', createdAt: 'string', updatedAt: 'string' },
  courseSessions: { id: 'number', courseId: 'number', dayOfWeek: 'number', startPeriod: 'number', endPeriod: 'number', createdAt: 'string', updatedAt: 'string' },
  todos: { id: 'number', title: 'string', scope: 'string', priority: 'number', done: 'boolean', createdAt: 'string', updatedAt: 'string' },
  pomodoroSessions: { id: 'number', startedAt: 'string', plannedMinutes: 'number', mode: 'string', completed: 'boolean', interrupted: 'boolean', createdAt: 'string' },
  countdowns: { id: 'number', title: 'string', date: 'string', repeatYearly: 'boolean', createdAt: 'string', updatedAt: 'string' },
  goals: { id: 'number', title: 'string', period: 'string', targetCount: 'number', createdAt: 'string', updatedAt: 'string' },
  goalCheckins: { id: 'number', goalId: 'number', date: 'string', createdAt: 'string' },
  objectives: { id: 'number', title: 'string', periodType: 'string', startDate: 'string', endDate: 'string', createdAt: 'string', updatedAt: 'string' },
  keyResults: { id: 'number', objectiveId: 'number', title: 'string', startValue: 'number', targetValue: 'number', currentValue: 'number', createdAt: 'string', updatedAt: 'string' },
  diaries: { id: 'number', date: 'string', content: 'string', mood: 'number', createdAt: 'string', updatedAt: 'string' },
  reviews: { id: 'number', period: 'string', startDate: 'string', endDate: 'string', content: 'string', createdAt: 'string', updatedAt: 'string' },
}

const optionalFields: Record<keyof BackupData, Record<string, FieldType>> = {
  semesters: { isSample: 'boolean' },
  courses: { isSample: 'boolean', teacher: 'string' },
  courseSessions: { weeks: 'number[]', location: 'string', teacher: 'string' },
  todos: { isSample: 'boolean', courseId: 'number', note: 'string', dueDate: 'string', dueAt: 'string', doneAt: 'string', reminded: 'boolean' },
  pomodoroSessions: { courseId: 'number', todoId: 'number', actualMinutes: 'number' },
  countdowns: { isSample: 'boolean', note: 'string' },
  goals: { isSample: 'boolean' },
  goalCheckins: {},
  objectives: { description: 'string' },
  keyResults: { unit: 'string' },
  diaries: {},
  reviews: {},
}

function matchesType(value: unknown, type: FieldType) {
  if (type === 'number[]') return Array.isArray(value) && value.every((item) => typeof item === 'number')
  return typeof value === type
}

function ensure(condition: unknown, message: string) {
  if (!condition) throw new Error(`备份文件无效：${message}`)
}

function collectIds(table: string, records: Array<{ id?: number }>) {
  const ids = new Set<number>()
  for (const record of records) {
    ensure(Number.isInteger(record.id) && record.id! > 0, `${table}.id 必须为正整数`)
    ensure(!ids.has(record.id!), `${table}.id 不能重复`)
    ids.add(record.id!)
  }
  return ids
}

function validateSemantics(data: BackupData) {
  const semesterIds = collectIds('semesters', data.semesters)
  const courseIds = collectIds('courses', data.courses)
  collectIds('courseSessions', data.courseSessions)
  collectIds('todos', data.todos)
  collectIds('pomodoroSessions', data.pomodoroSessions)
  const goalIds = collectIds('goals', data.goals)
  collectIds('goalCheckins', data.goalCheckins)
  const objectiveIds = collectIds('objectives', data.objectives)
  collectIds('keyResults', data.keyResults)
  collectIds('diaries', data.diaries)
  collectIds('reviews', data.reviews)

  for (const semester of data.semesters) {
    ensure(Number.isInteger(semester.totalWeeks) && semester.totalWeeks > 0, 'totalWeeks 必须为正整数')
  }
  for (const course of data.courses) {
    ensure(['everyWeek', 'byWeeks'].includes(course.weekMode), 'courses.weekMode 不受支持')
    ensure(semesterIds.has(course.semesterId), '课程关联的学期不存在')
  }
  for (const session of data.courseSessions) {
    ensure(courseIds.has(session.courseId), '课段关联的课程不存在')
    ensure(Number.isInteger(session.dayOfWeek) && session.dayOfWeek >= 1 && session.dayOfWeek <= 7, 'dayOfWeek 必须为 1 至 7')
    ensure(Number.isInteger(session.startPeriod) && session.startPeriod >= 1 && session.startPeriod <= 12, 'startPeriod 必须为 1 至 12')
    ensure(Number.isInteger(session.endPeriod) && session.endPeriod >= session.startPeriod && session.endPeriod <= 12, 'endPeriod 范围不正确')
    ensure(!session.weeks || session.weeks.every((week) => Number.isInteger(week) && week > 0), 'weeks 必须包含正整数')
  }
  for (const todo of data.todos) {
    ensure(['course', 'daily'].includes(todo.scope), 'todos.scope 不受支持')
    ensure([0, 1, 2].includes(todo.priority), 'todos.priority 不受支持')
    ensure(todo.scope !== 'daily' || todo.dueDate, '日常待办缺少 dueDate')
    ensure(todo.courseId === undefined || courseIds.has(todo.courseId), '待办关联的课程不存在')
  }
  // 删除待办后仍允许保留历史专注记录，因此不要求 todoId 存在于当前待办表中。
  for (const pomodoro of data.pomodoroSessions) {
    ensure(['focus', 'shortBreak', 'longBreak'].includes(pomodoro.mode), 'pomodoroSessions.mode 不受支持')
    ensure(Number.isFinite(pomodoro.plannedMinutes) && pomodoro.plannedMinutes > 0, 'plannedMinutes 必须大于 0')
    ensure(pomodoro.actualMinutes === undefined || (Number.isFinite(pomodoro.actualMinutes) && pomodoro.actualMinutes >= 0), 'actualMinutes 不能小于 0')
    ensure(pomodoro.courseId === undefined || courseIds.has(pomodoro.courseId), '专注记录关联的课程不存在')
    ensure(pomodoro.todoId === undefined || (Number.isInteger(pomodoro.todoId) && pomodoro.todoId > 0), 'todoId 必须为正整数')
  }
  for (const goal of data.goals) {
    ensure(['day', 'week', 'month'].includes(goal.period), 'goals.period 不受支持')
    ensure(Number.isInteger(goal.targetCount) && goal.targetCount >= 1, 'goals.targetCount 必须为正整数')
  }
  for (const checkin of data.goalCheckins) {
    ensure(goalIds.has(checkin.goalId), '打卡记录关联的目标不存在')
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(checkin.date), 'goalCheckins.date 格式应为 YYYY-MM-DD')
  }
  for (const objective of data.objectives) {
    ensure(['semester', 'quarter', 'custom'].includes(objective.periodType), 'objectives.periodType 不受支持')
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(objective.startDate), 'objectives.startDate 格式应为 YYYY-MM-DD')
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(objective.endDate), 'objectives.endDate 格式应为 YYYY-MM-DD')
    ensure(objective.endDate >= objective.startDate, 'objectives 的结束日期不能早于开始日期')
  }
  for (const kr of data.keyResults) {
    ensure(objectiveIds.has(kr.objectiveId), '关键结果关联的目标不存在')
    ensure(Number.isFinite(kr.startValue), 'keyResults.startValue 必须为数字')
    ensure(Number.isFinite(kr.targetValue), 'keyResults.targetValue 必须为数字')
    ensure(Number.isFinite(kr.currentValue), 'keyResults.currentValue 必须为数字')
  }
  for (const diary of data.diaries) {
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(diary.date), 'diaries.date 格式应为 YYYY-MM-DD')
    ensure([1, 2, 3, 4, 5].includes(diary.mood), 'diaries.mood 必须为 1 至 5')
  }
  for (const review of data.reviews) {
    ensure(['week', 'month'].includes(review.period), 'reviews.period 不受支持')
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(review.startDate), 'reviews.startDate 格式应为 YYYY-MM-DD')
    ensure(/^\d{4}-\d{2}-\d{2}$/.test(review.endDate), 'reviews.endDate 格式应为 YYYY-MM-DD')
    ensure(review.endDate >= review.startDate, 'reviews 的结束日期不能早于开始日期')
  }
}

function parseBackup(json: string): BackupData {
  let backup: unknown
  try {
    backup = JSON.parse(json)
  } catch {
    throw new Error('备份文件无效：不是 JSON 文件')
  }

  if (!backup || typeof backup !== 'object') throw new Error('备份文件无效')
  const candidate = backup as { version?: unknown; data?: unknown }
  if (candidate.version !== 1 || !candidate.data || typeof candidate.data !== 'object') {
    throw new Error('备份文件无效或版本不受支持')
  }

  const data = candidate.data as Record<string, unknown>
  // countdowns 是后加的表，旧备份没有该字段时按空数组处理，保证向前兼容
  if (data.countdowns === undefined) data.countdowns = []
  // 目标与打卡同样是后加的，旧备份按空数组处理
  if (data.goals === undefined) data.goals = []
  if (data.goalCheckins === undefined) data.goalCheckins = []
  // OKR 两张表同样是后加的，旧备份按空数组处理
  if (data.objectives === undefined) data.objectives = []
  if (data.keyResults === undefined) data.keyResults = []
  // 日记也是后加的，旧备份缺少该字段时按空数组处理
  if (data.diaries === undefined) data.diaries = []
  // 周月总结同样是后加的，旧备份按空数组处理
  if (data.reviews === undefined) data.reviews = []
  for (const table of Object.keys(requiredFields) as Array<keyof BackupData>) {
    const rows = data[table]
    if (!Array.isArray(rows)) throw new Error(`备份文件无效：缺少 ${table} 数据`)
    for (const row of rows) {
      if (!row || typeof row !== 'object') throw new Error(`备份文件无效：${table} 记录损坏`)
      const record = row as Record<string, unknown>
      for (const [field, type] of Object.entries(requiredFields[table])) {
        if (!matchesType(record[field], type)) throw new Error(`备份文件无效：${table}.${field} 字段损坏`)
      }
      for (const [field, type] of Object.entries(optionalFields[table])) {
        if (record[field] !== undefined && !matchesType(record[field], type)) {
          throw new Error(`备份文件无效：${table}.${field} 字段损坏`)
        }
      }
    }
  }

  const validated = data as unknown as BackupData
  validateSemantics(validated)
  return validated
}

export async function exportBackup() {
  const [semesters, courses, courseSessions, todos, pomodoroSessions, countdowns, goals, goalCheckins, objectives, keyResults, diaries, reviews] = await Promise.all([
    db.semesters.toArray(),
    db.courses.toArray(),
    db.courseSessions.toArray(),
    db.todos.toArray(),
    db.pomodoroSessions.toArray(),
    db.countdowns.toArray(),
    db.goals.toArray(),
    db.goalCheckins.toArray(),
    db.objectives.toArray(),
    db.keyResults.toArray(),
    db.diaries.toArray(),
    db.reviews.toArray(),
  ])

  return JSON.stringify({
    version: 1,
    exportedAt: new Date().toISOString(),
    data: { semesters, courses, courseSessions, todos, pomodoroSessions, countdowns, goals, goalCheckins, objectives, keyResults, diaries, reviews },
  }, null, 2)
}

export async function importBackup(json: string) {
  const { semesters, courses, courseSessions, todos, pomodoroSessions, countdowns, goals, goalCheckins, objectives, keyResults, diaries, reviews } = parseBackup(json)

  await db.transaction('rw', [db.semesters, db.courses, db.courseSessions, db.todos, db.pomodoroSessions, db.countdowns, db.goals, db.goalCheckins, db.objectives, db.keyResults, db.diaries, db.reviews], async () => {
    await Promise.all([
      db.semesters.clear(),
      db.courses.clear(),
      db.courseSessions.clear(),
      db.todos.clear(),
      db.pomodoroSessions.clear(),
      db.countdowns.clear(),
      db.goals.clear(),
      db.goalCheckins.clear(),
      db.objectives.clear(),
      db.keyResults.clear(),
      db.diaries.clear(),
      db.reviews.clear(),
    ])
    await Promise.all([
      db.semesters.bulkAdd(semesters),
      db.courses.bulkAdd(courses),
      db.courseSessions.bulkAdd(courseSessions),
      db.todos.bulkAdd(todos),
      db.pomodoroSessions.bulkAdd(pomodoroSessions),
      db.countdowns.bulkAdd(countdowns),
      db.goals.bulkAdd(goals),
      db.goalCheckins.bulkAdd(goalCheckins),
      db.objectives.bulkAdd(objectives),
      db.keyResults.bulkAdd(keyResults),
      db.diaries.bulkAdd(diaries),
      db.reviews.bulkAdd(reviews),
    ])
  })
  disableSampleSeed()
}

export async function clearAllData() {
  await db.transaction('rw', [db.semesters, db.courses, db.courseSessions, db.todos, db.pomodoroSessions, db.countdowns, db.goals, db.goalCheckins, db.objectives, db.keyResults, db.diaries, db.reviews], async () => {
    await Promise.all([
      db.semesters.clear(),
      db.courses.clear(),
      db.courseSessions.clear(),
      db.todos.clear(),
      db.pomodoroSessions.clear(),
      db.countdowns.clear(),
      db.goals.clear(),
      db.goalCheckins.clear(),
      db.objectives.clear(),
      db.keyResults.clear(),
      db.diaries.clear(),
      db.reviews.clear(),
    ])
  })
  disableSampleSeed()
}

export async function clearSampleData() {
  await db.transaction('rw', [db.semesters, db.courses, db.courseSessions, db.todos, db.pomodoroSessions, db.goals, db.goalCheckins], async () => {
    const [semesters, courses, sessions, todos, pomodoros] = await Promise.all([
      db.semesters.toArray(),
      db.courses.toArray(),
      db.courseSessions.toArray(),
      db.todos.toArray(),
      db.pomodoroSessions.toArray(),
    ])

    const semesterMap = new Map(semesters.map((semester) => [semester.id, semester]))
    const sampleSemesters = semesters.filter((semester) =>
      semester.isSample || semester.name === '2026年春季学期'
    )
    const sampleSemesterIds = new Set(sampleSemesters.map((semester) => semester.id!))
    const sampleCreatedAt = new Set(sampleSemesters.map((semester) => semester.createdAt))
    const sampleCourseNames = ['高等数学', '大学英语', '数据结构']
    const sampleCourses = courses.filter((course) =>
      course.isSample || (
        sampleSemesterIds.has(course.semesterId) &&
        course.createdAt === semesterMap.get(course.semesterId)?.createdAt &&
        sampleCourseNames.includes(course.name)
      )
    )
    const sampleCourseIds = new Set(sampleCourses.map((course) => course.id!))
    const sampleTodos = todos.filter((todo) =>
      todo.isSample || (
        sampleCreatedAt.has(todo.createdAt) &&
        ['完成第3章习题', '背英语单词 50 个'].includes(todo.title)
      )
    )
    const sampleTodoIds = new Set(sampleTodos.map((todo) => todo.id!))
    const sampleSessionIds = sessions
      .filter((session) => sampleCourseIds.has(session.courseId))
      .map((session) => session.id!)

    await Promise.all(todos.map((todo) => {
      if (!sampleTodoIds.has(todo.id!) && todo.courseId && sampleCourseIds.has(todo.courseId)) {
        return db.todos.update(todo.id!, { courseId: undefined })
      }
    }))
    await Promise.all(pomodoros.map((pomodoro) => {
      const courseId = pomodoro.courseId && sampleCourseIds.has(pomodoro.courseId)
        ? undefined
        : pomodoro.courseId
      const todoId = pomodoro.todoId && sampleTodoIds.has(pomodoro.todoId)
        ? undefined
        : pomodoro.todoId
      if (courseId !== pomodoro.courseId || todoId !== pomodoro.todoId) {
        return db.pomodoroSessions.update(pomodoro.id!, { courseId, todoId })
      }
    }))

    await Promise.all([
      db.courseSessions.bulkDelete(sampleSessionIds),
      db.courses.bulkDelete([...sampleCourseIds]),
      db.todos.bulkDelete([...sampleTodoIds]),
    ])

    const remainingSemesterIds = new Set(
      courses.filter((course) => !sampleCourseIds.has(course.id!)).map((course) => course.semesterId)
    )
    const emptySampleSemesterIds = [...sampleSemesterIds].filter((id) => !remainingSemesterIds.has(id))
    await db.semesters.bulkDelete(emptySampleSemesterIds)

    // 示例目标连同它的打卡记录一起清掉
    const sampleGoals = (await db.goals.toArray()).filter((goal) => goal.isSample)
    const sampleGoalIds = sampleGoals.map((goal) => goal.id!)
    if (sampleGoalIds.length > 0) {
      await db.goalCheckins.where('goalId').anyOf(sampleGoalIds).delete()
      await db.goals.bulkDelete(sampleGoalIds)
    }
  })
  disableSampleSeed()
}
