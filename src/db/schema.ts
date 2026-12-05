import Dexie, { type Table } from 'dexie'

// ========== 类型定义 ==========
// 注意：自增主键 id 在 add() 时不传，所以接口里标为可选；
// 但查询出来的对象一定有 id，使用时可视为必填。

export interface Semester {
  id?: number
  isSample?: boolean
  name: string
  /** YYYY-MM-DD 该学期第1周周一 */
  startDate: string
  totalWeeks: number
  createdAt: string
  updatedAt: string
}

export interface Course {
  id?: number
  isSample?: boolean
  semesterId: number
  name: string
  teacher?: string
  /** 课程默认上课地点，时段未单独设置时沿用 */
  location?: string
  /** 预设色板 key：moss/fog/clay/lotus/mustard/brick/slate/apricot */
  color: string
  /** MVP 先只做 everyWeek；byWeeks 后续扩展 */
  weekMode: 'everyWeek' | 'byWeeks'
  createdAt: string
  updatedAt: string
}

export interface CourseSession {
  id?: number
  courseId: number
  /** 1=周一 ... 7=周日 */
  dayOfWeek: number
  /** 节次 1..12 */
  startPeriod: number
  endPeriod: number
  /** weekMode='byWeeks' 时生效，everyWeek 忽略 */
  weeks?: number[]
  location?: string
  teacher?: string
  createdAt: string
  updatedAt: string
}

export interface Todo {
  id?: number
  isSample?: boolean
  courseId?: number
  title: string
  note?: string
  /** daily=指定日期；course=归属课程（无具体日期） */
  scope: 'course' | 'daily'
  /** scope='daily' 时必填，YYYY-MM-DD */
  dueDate?: string
  /** 可选，带时刻的截止时间 */
  dueAt?: string
  priority: 0 | 1 | 2
  done: boolean
  doneAt?: string
  /** 截止时刻已提醒过，避免重复弹 */
  reminded?: boolean
  createdAt: string
  updatedAt: string
}

export interface PomodoroSession {
  id?: number
  courseId?: number
  todoId?: number
  startedAt: string
  plannedMinutes: number
  actualMinutes?: number
  mode: 'focus' | 'shortBreak' | 'longBreak'
  completed: boolean
  interrupted: boolean
  createdAt: string
}

export interface Countdown {
  id?: number
  isSample?: boolean
  title: string
  /** YYYY-MM-DD；repeatYearly 时只取月和日 */
  date: string
  note?: string
  /** 生日、纪念日这类每年重复的事件 */
  repeatYearly: boolean
  createdAt: string
  updatedAt: string
}

export interface Goal {
  id?: number
  isSample?: boolean
  title: string
  /** 重复周期 */
  period: 'day' | 'week' | 'month'
  /** 每个周期需要打卡的次数；1 表示按期打卡，大于 1 表示计数型 */
  targetCount: number
  createdAt: string
  updatedAt: string
}

export interface GoalCheckin {
  id?: number
  goalId: number
  /** 打卡发生在哪一天，YYYY-MM-DD */
  date: string
  createdAt: string
}

/** OKR 周期方式：跟随学期 / 按季度 / 自定义起止 */
export type OkrPeriodType = 'semester' | 'quarter' | 'custom'

export interface Objective {
  id?: number
  title: string
  /** 一句话说明为什么要做这件事，可空 */
  description?: string
  periodType: OkrPeriodType
  /** YYYY-MM-DD，保存时写入快照 */
  startDate: string
  endDate: string
  createdAt: string
  updatedAt: string
}

export interface KeyResult {
  id?: number
  objectiveId: number
  title: string
  /** 起始值，默认 0；可大于目标值表示「递减型」KR */
  startValue: number
  targetValue: number
  /** 当前值 */
  currentValue: number
  /** 单位，如「套」「小时」「%」，可空 */
  unit?: string
  createdAt: string
  updatedAt: string
}

export interface Diary {
  id?: number
  /** YYYY-MM-DD，一天最多一篇 */
  date: string
  content: string
  /** 心情等级：1 很差 · 2 低落 · 3 一般 · 4 不错 · 5 很好 */
  mood: 1 | 2 | 3 | 4 | 5
  createdAt: string
  updatedAt: string
}

/** 总结周期：周总结 / 月总结 */
export type ReviewPeriod = 'week' | 'month'

export interface Review {
  id?: number
  period: ReviewPeriod
  /** 周期起点：周为周一，月为 1 号，YYYY-MM-DD */
  startDate: string
  /** 周期终点：周为周日，月为月末，YYYY-MM-DD */
  endDate: string
  content: string
  createdAt: string
  updatedAt: string
}

// ========== Dexie 数据库 ==========

export class NoDelayDB extends Dexie {
  semesters!: Table<Semester, number>
  courses!: Table<Course, number>
  courseSessions!: Table<CourseSession, number>
  todos!: Table<Todo, number>
  pomodoroSessions!: Table<PomodoroSession, number>
  countdowns!: Table<Countdown, number>
  goals!: Table<Goal, number>
  goalCheckins!: Table<GoalCheckin, number>
  objectives!: Table<Objective, number>
  keyResults!: Table<KeyResult, number>
  diaries!: Table<Diary, number>
  reviews!: Table<Review, number>

  constructor() {
    super('nodelay')
    this.version(1).stores({
      semesters: '++id, semesterId',
      courses: '++id, semesterId, name',
      courseSessions: '++id, courseId, dayOfWeek, [courseId+dayOfWeek]',
      todos: '++id, courseId, scope, dueDate, done, updatedAt',
      pomodoroSessions: '++id, courseId, todoId, startedAt, completed',
    })
    // v2 新增倒数日，旧数据自动保留
    this.version(2).stores({
      countdowns: '++id, date, repeatYearly',
    })
    // v3 新增目标与打卡记录
    this.version(3).stores({
      goals: '++id, period, createdAt',
      goalCheckins: '++id, goalId, date, [goalId+date]',
    })
    // v4 新增日记
    this.version(4).stores({
      diaries: '++id, date, updatedAt',
    })
    // v5 新增 OKR：目标与关键结果
    this.version(5).stores({
      objectives: '++id, createdAt',
      keyResults: '++id, objectiveId',
    })
    // v6 新增周/月总结；同一周期只允许一篇
    this.version(6).stores({
      reviews: '++id, period, startDate, &[period+startDate]',
    })
  }
}

export const db = new NoDelayDB()
