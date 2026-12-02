import 'fake-indexeddb/auto'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from './schema'
import { seedIfEmpty } from './seed'
import { clearAllData, clearSampleData, exportBackup, importBackup } from './backup'

const now = new Date().toISOString()

beforeEach(async () => {
  await db.delete()
  await db.open()
  const values = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  })
})

afterEach(() => vi.unstubAllGlobals())
afterAll(() => db.close())

describe('exportBackup', () => {
  it('exports all data tables and preserves record ids', async () => {
    await seedIfEmpty()
    const pomodoroId = await db.pomodoroSessions.add({
      startedAt: now,
      plannedMinutes: 25,
      actualMinutes: 25,
      mode: 'focus',
      completed: true,
      interrupted: false,
      createdAt: now,
    })
    const countdownId = await db.countdowns.add({
      title: '期末考试',
      date: '2026-12-20',
      repeatYearly: false,
      createdAt: now,
      updatedAt: now,
    })

    const backup = JSON.parse(await exportBackup())

    expect(backup.version).toBe(1)
    expect(backup.exportedAt).toEqual(expect.any(String))
    expect(backup.data.semesters).toHaveLength(1)
    expect(backup.data.courses).toHaveLength(3)
    expect(backup.data.courseSessions).toHaveLength(5)
    expect(backup.data.todos).toHaveLength(2)
    expect(backup.data.pomodoroSessions).toHaveLength(1)
    expect(backup.data.pomodoroSessions[0].id).toBe(pomodoroId)
    expect(backup.data.countdowns).toHaveLength(1)
    expect(backup.data.countdowns[0].id).toBe(countdownId)

    for (const table of Object.values(backup.data) as Array<Array<{ id: number }>>) {
      for (const record of table) {
        expect(record.id).toEqual(expect.any(Number))
      }
    }
  })
})

describe('importBackup', () => {
  it('replaces current data with the exact backup contents', async () => {
    await seedIfEmpty()
    const backup = await exportBackup()
    const expected = JSON.parse(backup).data

    await db.delete()
    await db.open()
    await db.semesters.add({
      name: '不应保留的当前学期',
      startDate: '2026-01-05',
      totalWeeks: 18,
      createdAt: now,
      updatedAt: now,
    })

    await importBackup(backup)

    expect(await db.semesters.toArray()).toEqual(expected.semesters)
    expect(await db.courses.toArray()).toEqual(expected.courses)
    expect(await db.courseSessions.toArray()).toEqual(expected.courseSessions)
    expect(await db.todos.toArray()).toEqual(expected.todos)
    expect(await db.pomodoroSessions.toArray()).toEqual(expected.pomodoroSessions)
    expect(await db.countdowns.toArray()).toEqual(expected.countdowns)
  })

  it('rejects a damaged backup without changing current data', async () => {
    await seedIfEmpty()
    const before = JSON.parse(await exportBackup()).data
    const damaged = JSON.parse(await exportBackup())
    damaged.data.courses[0].name = null

    await expect(importBackup(JSON.stringify(damaged))).rejects.toThrow('备份文件无效')

    expect(await db.semesters.toArray()).toEqual(before.semesters)
    expect(await db.courses.toArray()).toEqual(before.courses)
    expect(await db.courseSessions.toArray()).toEqual(before.courseSessions)
    expect(await db.todos.toArray()).toEqual(before.todos)
    expect(await db.pomodoroSessions.toArray()).toEqual(before.pomodoroSessions)
  })

  it.each(['optionalFields', 'enumValues', 'relationships'])('rejects invalid %s without changing current data', async (caseName) => {
    await seedIfEmpty()
    const before = JSON.parse(await exportBackup()).data
    const damaged = JSON.parse(await exportBackup())
    if (caseName === 'optionalFields') damaged.data.courseSessions[0].weeks = {}
    if (caseName === 'enumValues') damaged.data.courses[0].weekMode = 'sometimes'
    if (caseName === 'relationships') damaged.data.courses[0].semesterId = 999999

    await expect(importBackup(JSON.stringify(damaged))).rejects.toThrow('备份文件无效')
    expect(JSON.parse(await exportBackup()).data).toEqual(before)
  })

  it('accepts historical focus records whose todo was deleted', async () => {
    await seedIfEmpty()
    const todo = await db.todos.orderBy('id').first()
    if (!todo) throw new Error('缺少测试待办')
    const pomodoroId = await db.pomodoroSessions.add({
      todoId: todo.id,
      startedAt: now,
      plannedMinutes: 25,
      mode: 'focus',
      completed: true,
      interrupted: false,
      createdAt: now,
    })
    await db.todos.delete(todo.id!)
    const backup = await exportBackup()

    await clearAllData()
    await importBackup(backup)

    expect((await db.pomodoroSessions.get(pomodoroId))?.todoId).toBe(todo.id)
  })
})

describe('clearAllData', () => {
  it('clears all data tables', async () => {
    await seedIfEmpty()
    await db.countdowns.add({
      title: '期末考试',
      date: '2026-12-20',
      repeatYearly: false,
      createdAt: now,
      updatedAt: now,
    })

    await clearAllData()

    expect(await db.semesters.count()).toBe(0)
    expect(await db.courses.count()).toBe(0)
    expect(await db.courseSessions.count()).toBe(0)
    expect(await db.todos.count()).toBe(0)
    expect(await db.pomodoroSessions.count()).toBe(0)
    expect(await db.countdowns.count()).toBe(0)
    expect(await db.goals.count()).toBe(0)
    expect(await db.goalCheckins.count()).toBe(0)
  })
})

describe('clearSampleData', () => {
  it('removes seeded records but preserves and unlinks user-created data', async () => {
    await seedIfEmpty()
    const semester = await db.semesters.orderBy('id').last()
    const sampleCourse = await db.courses.where('name').equals('高等数学').first()
    if (!semester || !sampleCourse) throw new Error('缺少测试示例数据')

    const customCourseId = await db.courses.add({
      semesterId: semester.id!,
      name: '我的课程',
      color: 'moss',
      weekMode: 'everyWeek',
      createdAt: now,
      updatedAt: now,
    })
    const customTodoId = await db.todos.add({
      courseId: sampleCourse.id,
      title: '我的待办',
      scope: 'course',
      priority: 1,
      done: false,
      createdAt: now,
      updatedAt: now,
    })
    const customPomodoroId = await db.pomodoroSessions.add({
      courseId: sampleCourse.id,
      todoId: customTodoId,
      startedAt: now,
      plannedMinutes: 25,
      mode: 'focus',
      completed: true,
      interrupted: false,
      createdAt: now,
    })

    await clearSampleData()

    expect((await db.courses.toArray()).map((course) => course.name)).toEqual(['我的课程'])
    expect((await db.courses.get(customCourseId))?.semesterId).toBe(semester.id)
    expect(await db.semesters.count()).toBe(1)
    expect(await db.courseSessions.count()).toBe(0)
    const customTodo = await db.todos.get(customTodoId)
    expect(customTodo).toMatchObject({ id: customTodoId, title: '我的待办' })
    expect(customTodo?.courseId).toBeUndefined()
    const customPomodoro = await db.pomodoroSessions.get(customPomodoroId)
    expect(customPomodoro).toMatchObject({ id: customPomodoroId, todoId: customTodoId })
    expect(customPomodoro?.courseId).toBeUndefined()
  })
})

describe('automatic sample seeding', () => {
  it.each(['import', 'clearSample', 'clearAll'])('stays disabled after %s', async (operation) => {
    await seedIfEmpty()
    const emptyBackup = JSON.stringify({
      version: 1,
      data: { semesters: [], courses: [], courseSessions: [], todos: [], pomodoroSessions: [] },
    })

    if (operation === 'import') await importBackup(emptyBackup)
    if (operation === 'clearSample') await clearSampleData()
    if (operation === 'clearAll') await clearAllData()
    await seedIfEmpty()

    expect(await db.semesters.count()).toBe(0)
    expect(await db.courses.count()).toBe(0)
    expect(await db.todos.count()).toBe(0)
  })
})

describe('goals in backup', () => {
  it('keeps goals and their check-ins across export and import', async () => {
    const goalId = await db.goals.add({
      title: '每天读书',
      period: 'day',
      targetCount: 2,
      createdAt: now,
      updatedAt: now,
    })
    await db.goalCheckins.add({ goalId, date: '2026-12-02', createdAt: now })

    const backup = await exportBackup()
    await clearAllData()
    await importBackup(backup)

    expect(await db.goals.count()).toBe(1)
    expect(await db.goalCheckins.count()).toBe(1)
    const checkin = await db.goalCheckins.toArray()
    expect(checkin[0].goalId).toBe(goalId)
  })

  it('accepts an older backup that has no goal tables', async () => {
    const legacy = JSON.stringify({
      version: 1,
      data: { semesters: [], courses: [], courseSessions: [], todos: [], pomodoroSessions: [], countdowns: [] },
    })

    await expect(importBackup(legacy)).resolves.toBeUndefined()
    expect(await db.goals.count()).toBe(0)
    expect(await db.goalCheckins.count()).toBe(0)
  })

  it('rejects a check-in pointing at a missing goal', async () => {
    const broken = JSON.stringify({
      version: 1,
      data: {
        semesters: [], courses: [], courseSessions: [], todos: [], pomodoroSessions: [], countdowns: [],
        goals: [],
        goalCheckins: [{ id: 1, goalId: 999, date: '2026-12-02', createdAt: now }],
      },
    })

    await expect(importBackup(broken)).rejects.toThrow('打卡记录关联的目标不存在')
  })
})
