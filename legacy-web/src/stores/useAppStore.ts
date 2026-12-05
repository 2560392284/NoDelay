import { create } from 'zustand'

export type Stage = 'university' | 'senior' | 'junior'
export type Theme = 'light' | 'dark' | 'system'
/** 目标页展示方式：OKR 与习惯打卡都显示 / 只看其一 */
export type GoalMode = 'both' | 'okr' | 'habit'

function readGoalMode(): GoalMode {
  if (typeof window === 'undefined') return 'both'
  const saved = localStorage.getItem('nodelay.goalMode')
  return saved === 'okr' || saved === 'habit' ? saved : 'both'
}

/** 提醒开关默认开启，只有显式存过 false 才关闭 */
function readFlag(key: string): boolean {
  if (typeof window === 'undefined') return true
  return localStorage.getItem(key) !== 'false'
}

interface AppState {
  // 学段：首次启动选择，决定课表/待办的字段可见性和文案
  stage: Stage | null
  setStage: (s: Stage) => void

  // 主题
  theme: Theme
  setTheme: (t: Theme) => void

  // 是否完成过首次启动引导
  onboarded: boolean
  completeOnboarding: () => void

  // 课表是否显示周末两天
  showWeekend: boolean
  setShowWeekend: (v: boolean) => void

  // 目标页展示方式
  goalMode: GoalMode
  setGoalMode: (m: GoalMode) => void

  // 提醒：系统通知与提示音
  notificationsEnabled: boolean
  setNotificationsEnabled: (v: boolean) => void
  soundEnabled: boolean
  setSoundEnabled: (v: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  // 优先从 localStorage 读取
  stage: (typeof window !== 'undefined' && localStorage.getItem('nodelay.stage') as Stage) || null,
  theme: (typeof window !== 'undefined' && localStorage.getItem('nodelay.theme') as Theme) || 'system',
  onboarded: typeof window !== 'undefined' && localStorage.getItem('nodelay.onboarded') === 'true',
  showWeekend: typeof window === 'undefined' || localStorage.getItem('nodelay.showWeekend') !== 'false',
  goalMode: readGoalMode(),
  notificationsEnabled: readFlag('nodelay.notifications'),
  soundEnabled: readFlag('nodelay.sound'),

  setStage: (s) => {
    localStorage.setItem('nodelay.stage', s)
    set({ stage: s, onboarded: true })
    localStorage.setItem('nodelay.onboarded', 'true')
  },

  setTheme: (t) => {
    localStorage.setItem('nodelay.theme', t)
    set({ theme: t })
    // 应用到 html 元素
    applyTheme(t)
  },

  completeOnboarding: () => {
    localStorage.setItem('nodelay.onboarded', 'true')
    set({ onboarded: true })
  },

  setShowWeekend: (v) => {
    localStorage.setItem('nodelay.showWeekend', String(v))
    set({ showWeekend: v })
  },

  setGoalMode: (m) => {
    localStorage.setItem('nodelay.goalMode', m)
    set({ goalMode: m })
  },

  setNotificationsEnabled: (v) => {
    localStorage.setItem('nodelay.notifications', String(v))
    set({ notificationsEnabled: v })
  },

  setSoundEnabled: (v) => {
    localStorage.setItem('nodelay.sound', String(v))
    set({ soundEnabled: v })
  },
}))

// 应用主题到 DOM
export function applyTheme(theme: Theme) {
  const root = document.documentElement
  if (theme === 'system') {
    root.removeAttribute('data-theme')
  } else {
    root.setAttribute('data-theme', theme)
  }
}
