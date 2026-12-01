import { Outlet, NavLink } from 'react-router-dom'
import {
  CalendarDays,
  Timer,
  Target,
  MoreHorizontal,
  LayoutGrid,
  CheckSquare,
  BookText,
  FileText,
  Clock,
  Settings as SettingsIcon,
} from 'lucide-react'

// 移动端底部 5 个 Tab
const mobileTabs = [
  { to: '/today', label: '今日', Icon: CalendarDays },
  { to: '/planner', label: '计划', Icon: CalendarDays },
  { to: '/focus', label: '专注', Icon: Timer },
  { to: '/goals', label: '目标', Icon: Target },
  { to: '/more', label: '更多', Icon: MoreHorizontal },
]

// 桌面端侧边栏全部入口
const desktopSections = [
  {
    title: '学习',
    items: [
      { to: '/today', label: '今日', Icon: CalendarDays },
      { to: '/timetable', label: '课表', Icon: LayoutGrid },
      { to: '/todos', label: '待办', Icon: CheckSquare },
      { to: '/planner', label: '计划', Icon: CalendarDays },
    ],
  },
  {
    title: '专注',
    items: [
      { to: '/focus', label: '番茄钟', Icon: Timer },
      { to: '/goals', label: '目标打卡', Icon: Target },
      { to: '/countdown', label: '倒数日', Icon: Clock },
    ],
  },
  {
    title: '复盘',
    items: [
      { to: '/diary', label: '日记', Icon: BookText },
      { to: '/review', label: '周月总结', Icon: FileText },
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
}: {
  to: string
  label: string
  Icon: typeof CalendarDays
}) {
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
      <Icon size={20} strokeWidth={1.8} />
      <span>{label}</span>
    </NavLink>
  )
}

export function AppShell() {
  return (
    <div className="min-h-[100dvh] bg-bg text-[var(--text)]">
      {/* 桌面端侧边栏（>=1024px 显示） */}
      <aside className="hidden lg:flex fixed top-0 left-0 bottom-0 w-[220px] border-r border-[var(--border)] bg-surface flex-col py-5 px-3 z-40">
        {/* Logo */}
        <div className="px-3 pb-6">
          <span className="text-lg font-bold text-[var(--accent)]">NoDelay</span>
        </div>

        <nav className="flex-1 overflow-y-auto">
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
      <main className="lg:ml-[220px] pb-20 lg:pb-0 min-h-[100dvh]">
        <div className="px-4 py-4 lg:px-6 lg:py-6 lg:max-w-[720px] lg:mx-auto animate-[fadeInUp_180ms_var(--ease-btn)]">
          <Outlet />
        </div>
      </main>

      {/* 移动端底部 Tab 栏 */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 pb-safe"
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
                  <Icon size={22} strokeWidth={isActive ? 2 : 1.5} fill={isActive ? 'currentColor' : 'none'} />
                  <span className="text-[11px] font-medium">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
