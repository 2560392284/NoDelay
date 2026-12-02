import { GraduationCap, BookOpen, School } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useAppStore } from '@/stores/useAppStore'
import type { Stage } from '@/stores/useAppStore'

interface StageCardProps {
  value: Stage
  icon: typeof GraduationCap
  title: string
  desc: string
  onClick: () => void
}

function StageCard({ icon: Icon, title, desc, onClick }: StageCardProps) {
  return (
    <button
      onClick={onClick}
      className="w-full p-5 rounded-card border border-[var(--border)] bg-surface text-left transition-[border-color,box-shadow,transform] hover:border-[var(--accent)] hover:shadow-[0_2px_12px_rgba(63,107,88,0.08)] active:scale-[0.99] min-h-[120px]"
    >
      <Icon size={28} strokeWidth={1.5} className="text-[var(--accent)] mb-3" />
      <div className="font-semibold text-[var(--text)] text-lg mb-1">{title}</div>
      <div className="text-[var(--text-muted)] text-[13px] leading-relaxed">{desc}</div>
    </button>
  )
}

export default function Onboarding() {
  const setStage = useAppStore((s) => s.setStage)
  const navigate = useNavigate()

  // 选完学段立即进入今日页，否则用户点完卡片还停在引导页，像是没反应
  const choose = (stage: Stage) => {
    setStage(stage)
    navigate('/today', { replace: true })
  }

  return (
    <div className="min-h-[100dvh] bg-bg flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-10">
          <h1 className="text-2xl font-bold text-[var(--text)] mb-2">欢迎使用 NoDelay</h1>
          <p className="text-[var(--text-muted)] text-[15px]">
            请选择你的学段，我会为你调整课表和待办的适配方式
          </p>
        </div>

        <div className="space-y-3">
          <StageCard
            value="university"
            icon={GraduationCap}
            title="大学"
            desc="按周排课、单双周、学分记录，待办独立于课程"
            onClick={() => choose('university')}
          />
          <StageCard
            value="senior"
            icon={BookOpen}
            title="高中"
            desc="固定每周排课，课程待办用词为「作业」"
            onClick={() => choose('senior')}
          />
          <StageCard
            value="junior"
            icon={School}
            title="初中"
            desc="简洁课表视图，快速录入各科作业"
            onClick={() => choose('junior')}
          />
        </div>
      </div>
    </div>
  )
}
