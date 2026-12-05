import { useEffect, useRef, useState } from 'react'
import { Bell, X } from 'lucide-react'
import { onReminder, type ReminderPayload } from '@/lib/notify'

interface ReminderItem extends ReminderPayload {
  id: number
}

const AUTO_DISMISS_MS = 8000
const MAX_VISIBLE = 3

/** 页面内提醒横幅：系统通知被拒绝或浏览器不支持时，仍然能看到提醒 */
export function ReminderBanner() {
  const [items, setItems] = useState<ReminderItem[]>([])
  const seq = useRef(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const unsubscribe = onReminder((payload) => {
      const id = ++seq.current
      setItems((list) => [...list.slice(-(MAX_VISIBLE - 1)), { ...payload, id }])
      const timer = window.setTimeout(() => {
        setItems((list) => list.filter((item) => item.id !== id))
      }, AUTO_DISMISS_MS)
      timers.current.push(timer)
    })

    return () => {
      unsubscribe()
      timers.current.forEach((timer) => window.clearTimeout(timer))
      timers.current = []
    }
  }, [])

  if (items.length === 0) return null

  return (
    <div className="fixed z-[60] left-3 right-3 bottom-20 lg:left-auto lg:right-6 lg:bottom-6 lg:w-[360px] space-y-2 pointer-events-none">
      {items.map((item) => (
        <div
          key={item.id}
          role="alert"
          className="pointer-events-auto flex items-start gap-3 rounded-card border border-[var(--border)] bg-surface px-4 py-3 shadow-[var(--shadow-float)] animate-[fadeInUp_180ms_var(--ease-btn)]"
        >
          <Bell size={18} className="shrink-0 mt-0.5 text-[var(--accent)]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold text-[var(--text)]">{item.title}</p>
            {item.body && (
              <p className="text-[13px] text-[var(--text-muted)] mt-1 break-words">{item.body}</p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setItems((list) => list.filter((entry) => entry.id !== item.id))}
            aria-label="关闭提醒"
            className="w-7 h-7 shrink-0 -mr-1 rounded-btn flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  )
}
