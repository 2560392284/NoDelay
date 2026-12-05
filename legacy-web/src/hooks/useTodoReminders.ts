import { useEffect, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type Todo } from '@/db/schema'
import { buildTodoReminder, dueTimestampOf } from '@/lib/reminders'
import { fireReminder } from '@/lib/notify'

/** 检查间隔：30 秒足够准，也不会明显耗电 */
const CHECK_INTERVAL_MS = 30_000
/** 超过 24 小时的过期待办只标记已提醒，不再弹出来打扰 */
const STALE_AFTER_MS = 24 * 60 * 60 * 1000

/**
 * 待办到点提醒：监听所有未完成、带日期和时刻、还没提醒过的日常待办。
 * 页面打开时每 30 秒检查一次，回到前台也会立即补查。
 */
export function useTodoReminders() {
  const pending = useLiveQuery(
    () =>
      db.todos
        .filter(
          (todo) =>
            !todo.done &&
            todo.scope === 'daily' &&
            !!todo.dueDate &&
            !!todo.dueAt &&
            !todo.reminded
        )
        .toArray(),
    []
  )
  // 同一条待办的同一个截止时刻只提醒一次；改过时间会生成新 key
  const notifiedKeys = useRef(new Set<string>())

  useEffect(() => {
    if (!pending || pending.length === 0) return

    let stopped = false

    async function check() {
      if (stopped) return
      const now = Date.now()
      const due: Todo[] = []
      const stale: Todo[] = []

      for (const todo of pending ?? []) {
        if (!todo.id) continue
        const key = `${todo.id}:${todo.dueDate} ${todo.dueAt}`
        if (notifiedKeys.current.has(key)) continue
        const at = dueTimestampOf(todo)
        if (at === null || at > now) continue
        notifiedKeys.current.add(key)
        if (now - at > STALE_AFTER_MS) {
          stale.push(todo)
        } else {
          due.push(todo)
        }
      }

      if (due.length > 0) {
        const { title, body } = buildTodoReminder(due)
        fireReminder({ title, body, tag: 'nodelay-todo' })
      }

      // 统一落库，避免每次查询都重新命中这些记录
      const ids = [...due, ...stale].map((todo) => todo.id!)
      if (ids.length > 0) {
        await db.todos.bulkUpdate(ids.map((key) => ({ key, changes: { reminded: true } })))
      }
    }

    void check()
    const timer = window.setInterval(() => void check(), CHECK_INTERVAL_MS)
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', handleVisible)

    return () => {
      stopped = true
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisible)
    }
  }, [pending])
}
