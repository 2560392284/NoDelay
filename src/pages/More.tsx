import { Link } from 'react-router-dom'
import { LayoutGrid, CheckSquare, BookText, FileText, Settings as SettingsIcon, Clock } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

interface MoreItemProps {
  to: string
  icon: LucideIcon
  label: string
}

function MoreItem({ to, icon: Icon, label }: MoreItemProps) {
  return (
    <Link
      to={to}
      className="flex items-center gap-4 px-4 py-4 rounded-card border border-[var(--border)] bg-surface hover:border-[var(--accent)] transition-colors"
    >
      <div className="w-10 h-10 rounded-btn bg-[var(--accent-soft)] flex items-center justify-center">
        <Icon size={20} strokeWidth={1.8} className="text-[var(--accent)]" />
      </div>
      <span className="font-medium text-[var(--text)]">{label}</span>
    </Link>
  )
}

export default function More() {
  return (
    <div className="content-max">
      <h1 className="text-2xl font-bold mb-6">更多</h1>
      <div className="space-y-3">
        <MoreItem to="/timetable" icon={LayoutGrid} label="课表管理" />
        <MoreItem to="/import" icon={LayoutGrid} label="导入课表" />
        <MoreItem to="/todos" icon={CheckSquare} label="全部待办" />
        <MoreItem to="/countdown" icon={Clock} label="倒数日" />
        <MoreItem to="/diary" icon={BookText} label="日记" />
        <MoreItem to="/review" icon={FileText} label="周月总结" />
        <MoreItem to="/settings" icon={SettingsIcon} label="设置" />
      </div>
    </div>
  )
}
