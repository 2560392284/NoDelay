import { useEffect, useState } from 'react'

export type Platform = 'mobile' | 'desktop'

const BREAKPOINT = 1024

/**
 * 监听媒体查询，返回当前是 mobile 还是 desktop
 * —— 移动端：< 1024px（底部 Tab 栏导航）
 * —— 桌面端：≥ 1024px（侧边栏导航）
 */
export function usePlatform(): Platform {
  const getInitial = (): Platform => {
    if (typeof window === 'undefined') return 'mobile'
    return window.innerWidth >= BREAKPOINT ? 'desktop' : 'mobile'
  }

  const [platform, setPlatform] = useState<Platform>(getInitial)

  useEffect(() => {
    const mql = window.matchMedia(`(min-width: ${BREAKPOINT}px)`)
    const handler = (e: MediaQueryListEvent) => {
      setPlatform(e.matches ? 'desktop' : 'mobile')
    }
    setPlatform(mql.matches ? 'desktop' : 'mobile')
    // 现代浏览器
    if (mql.addEventListener) {
      mql.addEventListener('change', handler)
      return () => mql.removeEventListener('change', handler)
    }
    // 旧浏览器兼容
    mql.addListener(handler)
    return () => mql.removeListener(handler)
  }, [])

  return platform
}

export function useIsDesktop(): boolean {
  return usePlatform() === 'desktop'
}
