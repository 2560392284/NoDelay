import { Link } from 'react-router-dom'
import { LayoutGrid, CheckSquare, BookText, FileText, Settings as SettingsIcon, Clock, Target } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

interface MoreItemProps {
  to: string
  icon: LucideIcon
  label: string
  soon?: boolean
}

function MoreItem({ to, icon: Icon, label, soon }: MoreItemProps) {
  const inner = (
    <>
      <div className="w-10 h-10 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
        <Icon size={20} strokeWidth={1.8} className="text-[var(--accent)]" />
      </div>
      <span className="font-medium text-[var(--text)]">{label}</span>
      {soon && (
        <span className="ml-auto text-[11px] px-1.5 py-0.5 rounded-tag bg-[var(--surface-2)] text-[var(--text-muted)]">
          即将开放
        </span>
      )}
    </>
  )

  // 未实现的页面只展示不可点击的条目，避免点进去是一片空白
  if (soon) {
    return (
      <div
        aria-disabled="true"
        className="flex items-center gap-4 px-4 py-4 rounded-card border border-[var(--border)] bg-surface opacity-60 cursor-default"
      >
        {inner}
      </div>
    )
  }

  return (
    <Link
      to={to}
      className="flex items-center gap-4 px-4 py-4 rounded-card border border-[var(--border)] bg-surface hover:border-[var(--accent)] transition-colors"
    >
      {inner}
    </Link>
  )
}

export default function More() {
  return (
    <div className="content-max">
      <h1 className="text-2xl font-bold mb-6">更多</h1>
      <div className="space-y-3">
        <MoreItem to="/timetable" icon={LayoutGrid} label="课表管理" />
        <MoreItem to="/import" icon={LayoutGrid} label="导入课表" soon />
        <MoreItem to="/todos" icon={CheckSquare} label="全部待办" />
        <MoreItem to="/goals" icon={Target} label="目标打卡" />
        <MoreItem to="/countdown" icon={Clock} label="倒数日" />
        <MoreItem to="/diary" icon={BookText} label="日记" soon />
        <MoreItem to="/review" icon={FileText} label="周月总结" soon />
        <MoreItem to="/settings" icon={SettingsIcon} label="设置" />
      </div>
    </div>
  )
}
