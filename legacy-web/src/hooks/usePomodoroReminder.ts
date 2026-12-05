import { useEffect, useRef } from 'react'
import { MODE_MINUTES, useTimerStore } from '@/stores/useTimerStore'
import { fireReminder } from '@/lib/notify'

/**
 * 番茄钟结束提醒：计时状态变成 finished 时触发一次。
 * 计时本身由 AppShell 的全局 tick 驱动，切到其他页面也会正常结束。
 */
export function usePomodoroReminder() {
  const status = useTimerStore((s) => s.status)
  const mode = useTimerStore((s) => s.mode)
  const fired = useRef(false)

  useEffect(() => {
    if (status !== 'finished') {
      fired.current = false
      return
    }
    if (fired.current) return
    fired.current = true

    const isFocus = mode === 'focus'
    fireReminder(
      {
        title: isFocus ? '专注完成，休息一下吧' : '休息结束，继续专注',
        body: isFocus
          ? `已完成 ${MODE_MINUTES.focus} 分钟专注，记录已保存`
          : `${MODE_MINUTES[mode]} 分钟休息结束`,
        tag: 'nodelay-pomodoro',
        // 专注页本身已有结束文案，不再叠一条横幅
        inApp: !window.location.pathname.startsWith('/focus'),
      },
      { sound: true }
    )
  }, [status, mode])
}
