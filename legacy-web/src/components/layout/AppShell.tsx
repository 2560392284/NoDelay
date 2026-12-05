import { useEffect } from 'react'
import { Outlet, NavLink, Link, useLocation } from 'react-router-dom'
import {
  CalendarDays,
  CalendarCheck2,
  Timer,
  Target,
  MoreHorizontal,
  LayoutGrid,
  CheckSquare,
  BookText,
  Clock,
  Settings as SettingsIcon,
} from 'lucide-react'
import { ReminderBanner } from '@/components/ui/ReminderBanner'
import { useTodoReminders } from '@/hooks/useTodoReminders'
import { usePomodoroReminder } from '@/hooks/usePomodoroReminder'
import { useTimerStore } from '@/stores/useTimerStore'

// 移动端底部 5 个 Tab（只放已完成的页面，占位页不进底部栏）
const mobileTabs = [
  { to: '/today', label: '今日', Icon: CalendarDays },
  { to: '/todos', label: '待办', Icon: CheckSquare },
  { to: '/planner', label: '计划', Icon: CalendarCheck2 },
  { to: '/focus', label: '专注', Icon: Timer },
  { to: '/more', label: '更多', Icon: MoreHorizontal },
]

// 桌面端侧边栏全部入口；soon 标记尚未实现的页面，避免点进去是空页
const desktopSections: {
  title: string
  items: { to: string; label: string; Icon: typeof CalendarDays; soon?: boolean }[]
}[] = [
  {
    title: '学习',
    items: [
      { to: '/today', label: '今日', Icon: CalendarDays },
      { to: '/timetable', label: '课表', Icon: LayoutGrid },
      { to: '/todos', label: '待办', Icon: CheckSquare },
      { to: '/planner', label: '计划', Icon: CalendarCheck2 },
    ],
  },
  {
    title: '专注',
    items: [
      { to: '/focus', label: '番茄钟', Icon: Timer },
      { to: '/goals', label: '目标', Icon: Target },
      { to: '/countdown', label: '倒数日', Icon: Clock },
    ],
  },
  {
    title: '复盘',
    items: [
      { to: '/diary', label: '日记与总结', Icon: BookText },
    ],
  },
  {
    title: '',
    items: [
      { to: '/settings', label: '设置', Icon: SettingsIcon },
    ],
  },
]

function NavItem({
  to,
  label,
  Icon,
  soon,
}: {
  to: string
  label: string
  Icon: typeof CalendarDays
  soon?: boolean
}) {
  // 未实现的页面：不可点击，避免进到只有「即将推出」的空页
  if (soon) {
    return (
      <div
        aria-disabled="true"
        className="flex items-center gap-3 px-3 py-2.5 rounded-btn text-[15px] font-medium text-[var(--text-muted)] opacity-60 cursor-default"
      >
        <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
        <span>{label}</span>
        <span className="ml-auto text-[11px] px-1.5 py-0.5 rounded-tag bg-[var(--surface-2)] text-[var(--text-muted)]">
          即将开放
        </span>
      </div>
    )
  }

  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        [
          'flex items-center gap-3 px-3 py-2.5 rounded-btn text-[15px] font-medium transition-colors',
          isActive
            ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
            : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]',
        ].join(' ')
      }
    >
      <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
      <span>{label}</span>
    </NavLink>
  )
}

export function AppShell() {
  const { pathname } = useLocation()

  // 计时器全局运行：离开专注页后仍能按时结束并触发提醒
  useEffect(() => {
    const id = window.setInterval(() => useTimerStore.getState().tick(), 1000)
    const handleVisible = () => useTimerStore.getState().tick()
    document.addEventListener('visibilitychange', handleVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', handleVisible)
    }
  }, [])

  // 待办到点提醒与番茄钟结束提醒
  useTodoReminders()
  usePomodoroReminder()

  // 不同页面需要不同的画布宽度：课表要看 7 天，今日/计划要放下多栏，其余列表页保持窄栏易读
  const PAGE_WIDTH: Record<string, string> = {
    '/today': 'lg:max-w-[960px]',
    '/planner': 'lg:max-w-[880px]',
    '/timetable': 'lg:max-w-[1180px]',
    '/import': 'lg:max-w-[860px]',
  }
  const contentWidth = PAGE_WIDTH[pathname] ?? 'lg:max-w-[720px]'

  return (
    <div className="min-h-[100dvh] bg-bg text-[var(--text)]">
      {/* 键盘用户跳到主内容 */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-btn focus:bg-surface focus:text-[var(--accent)] focus:shadow-[var(--shadow-float)]"
      >
        跳到主要内容
      </a>

      {/* 桌面端侧边栏（>=1024px 显示） */}
      <aside className="hidden lg:flex fixed top-0 left-0 bottom-0 w-[220px] border-r border-[var(--border)] bg-surface flex-col py-5 px-3 z-40">
        {/* Logo */}
        <div className="px-3 pb-6">
          <Link
            to="/today"
            className="text-lg font-bold text-[var(--accent)] rounded-btn focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            NoDelay
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto overscroll-contain" aria-label="主导航">
          {desktopSections.map((section, idx) => (
            <div key={idx} className="mb-4">
              {section.title && (
                <div className="px-3 mb-2 text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase">
                  {section.title}
                </div>
              )}
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <NavItem key={item.to} {...item} />
                ))}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* 主内容区 */}
      <main id="main-content" className="lg:ml-[220px] pb-20 lg:pb-0 min-h-[100dvh]">
        <div
          className={[
            'px-4 py-4 lg:px-6 lg:py-6 lg:mx-auto animate-[fadeInUp_180ms_var(--ease-btn)]',
            contentWidth,
          ].join(' ')}
        >
          <Outlet />
        </div>
      </main>

      {/* 移动端底部 Tab 栏 */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe"
        aria-label="底部导航"
        style={{
          background: 'color-mix(in srgb, var(--surface) 88%, transparent)',
          backdropFilter: 'blur(12px)',
          borderTop: '1px solid var(--border)',
        }}
      >
        <div className="flex justify-around items-center h-14">
          {mobileTabs.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                [
                  'flex flex-col items-center justify-center flex-1 h-full gap-0.5',
                  isActive
                    ? 'text-[var(--accent)]'
                    : 'text-[var(--text-faint)]',
                ].join(' ')
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    size={22}
                    strokeWidth={isActive ? 2 : 1.5}
                    fill={isActive ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                  <span className="text-[11px] font-medium">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <ReminderBanner />
    </div>
  )
}
