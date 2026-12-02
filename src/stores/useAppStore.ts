import { create } from 'zustand'

export type Stage = 'university' | 'senior' | 'junior'
export type Theme = 'light' | 'dark' | 'system'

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
}

export const useAppStore = create<AppState>((set) => ({
  // 优先从 localStorage 读取
  stage: (typeof window !== 'undefined' && localStorage.getItem('nodelay.stage') as Stage) || null,
  theme: (typeof window !== 'undefined' && localStorage.getItem('nodelay.theme') as Theme) || 'system',
  onboarded: typeof window !== 'undefined' && localStorage.getItem('nodelay.onboarded') === 'true',
  showWeekend: typeof window === 'undefined' || localStorage.getItem('nodelay.showWeekend') !== 'false',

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
