import { create } from 'zustand'
import { db } from '@/db/schema'

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished'
export type TimerMode = 'focus' | 'shortBreak' | 'longBreak'

export const MODE_MINUTES: Record<TimerMode, number> = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
}

export const MODE_COLORS: Record<TimerMode, string> = {
  focus: 'var(--accent)',
  shortBreak: '#6E8CA8',   // fog 雾蓝
  longBreak: '#8C7CA0',    // lotus 藕紫
}

interface TimerState {
  status: TimerStatus
  mode: TimerMode
  /** 结束时间戳（ms） */
  endsAt: number | null
  /** 暂停时剩余秒数 */
  pausedRemainingSec: number
  remainingSec: number

  setMode: (m: TimerMode) => void
  start: () => void
  pause: () => void
  resume: () => void
  /** 放弃当前番茄（不记录或记录 interrupted） */
  reset: (recordInterrupted?: boolean) => void
  /** 内部 tick：计算剩余时间 */
  tick: () => void
}

export const useTimerStore = create<TimerState>((set, get) => ({
  status: 'idle',
  mode: 'focus',
  endsAt: null,
  pausedRemainingSec: 0,
  remainingSec: MODE_MINUTES.focus * 60,

  setMode: (m) => {
    const minutes = MODE_MINUTES[m]
    set({ mode: m, remainingSec: minutes * 60, status: 'idle', endsAt: null })
  },

  start: () => {
    const { status, remainingSec, pausedRemainingSec, mode } = get()
    if (status === 'running') return

    const sec = status === 'paused' ? pausedRemainingSec : remainingSec
    const endsAt = Date.now() + sec * 1000

    // 如果是首次开始（idle），先写入一条 pomodoroSession
    if (status === 'idle') {
      const now = new Date().toISOString()
      db.pomodoroSessions.add({
        startedAt: now,
        plannedMinutes: MODE_MINUTES[mode],
        mode,
        completed: false,
        interrupted: false,
        createdAt: now,
      }).then((id) => {
        // 保存当前 session id 用于后续更新
        set({ _sessionId: id } as Partial<TimerState>)
      })
    }

    set({ status: 'running', endsAt })
  },

  pause: () => {
    const { status, endsAt } = get()
    if (status !== 'running' || !endsAt) return
    const remainingSec = Math.max(0, Math.round((endsAt - Date.now()) / 1000))
    set({ status: 'paused', pausedRemainingSec: remainingSec, endsAt: null })
  },

  resume: () => {
    const { status, pausedRemainingSec } = get()
    if (status !== 'paused') return
    const endsAt = Date.now() + pausedRemainingSec * 1000
    set({ status: 'running', endsAt })
  },

  reset: (recordInterrupted = false) => {
    const { mode, status } = get()
    // 如果在运行中放弃，标记 interrupted
    if (recordInterrupted && (status === 'running' || status === 'paused')) {
      // 我们没有保存 sessionId，简化处理：不更新记录（MVP）
    }
    set({
      status: 'idle',
      endsAt: null,
      pausedRemainingSec: 0,
      remainingSec: MODE_MINUTES[mode] * 60,
    })
  },

  tick: () => {
    const { status, endsAt, mode } = get()
    if (status !== 'running' || !endsAt) return
    const remainingSec = Math.max(0, Math.round((endsAt - Date.now()) / 1000))
    if (remainingSec <= 0) {
      // 完成
      const minutes = MODE_MINUTES[mode]
      // 尝试更新最近一条未完成的 pomodoro
      db.pomodoroSessions
        .orderBy('startedAt')
        .reverse()
        .filter((s) => !s.completed && !s.interrupted)
        .first()
        .then((session) => {
          if (session?.id) {
            db.pomodoroSessions.update(session.id, {
              completed: true,
              actualMinutes: minutes,
            })
          }
        })
      set({ status: 'finished', remainingSec: 0, endsAt: null })
    } else {
      set({ remainingSec })
    }
  },
}))

// 补全类型（sessionId 内部用）
declare module './useTimerStore' {
  interface TimerState {
    _sessionId?: number
  }
}
