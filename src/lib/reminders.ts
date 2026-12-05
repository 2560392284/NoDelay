/** 待办提醒的纯计算，方便单独测试 */

export interface DueTodo {
  title: string
  dueDate?: string
  dueAt?: string
}

/** 把 dueDate(YYYY-MM-DD) + dueAt(HH:mm) 合成本地时间戳；缺失或格式非法返回 null */
export function dueTimestampOf(todo: Pick<DueTodo, 'dueDate' | 'dueAt'>): number | null {
  if (!todo.dueDate || !todo.dueAt) return null
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(todo.dueDate)
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(todo.dueAt)
  if (!dateMatch || !timeMatch) return null

  const year = Number(dateMatch[1])
  const month = Number(dateMatch[2])
  const day = Number(dateMatch[3])
  const hour = Number(timeMatch[1])
  const minute = Number(timeMatch[2])
  if (hour > 23 || minute > 59) return null

  const date = new Date(year, month - 1, day, hour, minute, 0, 0)
  // 2 月 31 日这类非法日期会被 Date 自动顺延，回读校验一次
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date.getTime()
}

/** 一条或多条待办到期时的提醒文案 */
export function buildTodoReminder(todos: DueTodo[]): { title: string; body: string } {
  if (todos.length === 1) {
    const todo = todos[0]
    return {
      title: `待办到期：${todo.title}`,
      body: [todo.dueDate, todo.dueAt].filter(Boolean).join(' '),
    }
  }

  const names = todos.slice(0, 3).map((todo) => todo.title).join('、')
  return {
    title: `${todos.length} 项待办已到截止时间`,
    body: todos.length > 3 ? `${names} 等 ${todos.length} 项` : names,
  }
}
