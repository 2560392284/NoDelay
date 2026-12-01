import { create } from 'zustand'
import { db } from '@/db/schema'

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished'
export type TimerMode = 'focus' | 'shortBreak' | 'longBreak'

export const MODE_MINUTES: Record<TimerMode, number> = {
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
}

/** 模式色走 CSS 变量，深浅色主题各自可读 */
export const MODE_COLORS: Record<TimerMode, string> = {
  focus: 'var(--mode-focus)',
  shortBreak: 'var(--mode-short)',
  longBreak: 'var(--mode-long)',
}

interface TimerState {
  status: TimerStatus
  mode: TimerMode
  /** 结束时间戳（ms） */
  endsAt: number | null
  /** 暂停时剩余秒数 */
  pausedRemainingSec: number
  remainingSec: number
  /** 当前正在进行的番茄记录 id，用于完成/中断时回写 */
  sessionId?: number

  setMode: (m: TimerMode) => void
  start: () => void
  pause: () => void
  resume: () => void
  /** 放弃当前番茄，recordInterrupted 为 true 时把记录标记为中断 */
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
  sessionId: undefined,

  setMode: (m) => {
    const minutes = MODE_MINUTES[m]
    set({ mode: m, remainingSec: minutes * 60, status: 'idle', endsAt: null, sessionId: undefined })
  },

  start: () => {
    const { status, remainingSec, pausedRemainingSec, mode } = get()
    if (status === 'running') return

    const sec = status === 'paused' ? pausedRemainingSec : remainingSec
    const endsAt = Date.now() + sec * 1000

    // 首次开始（idle）时新建一条番茄记录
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
        set({ sessionId: id })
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
    const { mode, status, sessionId } = get()

    // 运行中放弃：把这条记录标记为中断，避免它以「未完成」污染统计
    if (recordInterrupted && (status === 'running' || status === 'paused') && sessionId) {
      db.pomodoroSessions.update(sessionId, {
        completed: false,
        interrupted: true,
      })
    }

    set({
      status: 'idle',
      endsAt: null,
      pausedRemainingSec: 0,
      remainingSec: MODE_MINUTES[mode] * 60,
      sessionId: undefined,
    })
  },

  tick: () => {
    const { status, endsAt, mode, sessionId } = get()
    if (status !== 'running' || !endsAt) return
    const remainingSec = Math.max(0, Math.round((endsAt - Date.now()) / 1000))

    if (remainingSec <= 0) {
      const minutes = MODE_MINUTES[mode]
      if (sessionId) {
        db.pomodoroSessions.update(sessionId, {
          completed: true,
          actualMinutes: minutes,
        })
      }
      set({ status: 'finished', remainingSec: 0, endsAt: null, sessionId: undefined })
    } else {
      set({ remainingSec })
    }
  },
}))
