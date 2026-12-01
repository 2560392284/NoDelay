import { ChevronLeft, ChevronRight } from 'lucide-react'

interface WeekSwitcherProps {
  weekNum: number
  semesterTotalWeeks: number
  onPrev: () => void
  onNext: () => void
  onJumpToToday: () => void
}

export function WeekSwitcher({
  weekNum,
  semesterTotalWeeks,
  onPrev,
  onNext,
  onJumpToToday,
}: WeekSwitcherProps) {
  return (
    <div className="flex items-center justify-between mb-4">
      <button
        onClick={onPrev}
        className="w-9 h-9 flex items-center justify-center rounded-btn hover:bg-[var(--surface-2)] text-[var(--text-muted)]"
        aria-label="上一周"
      >
        <ChevronLeft size={20} />
      </button>

      <div className="flex items-center gap-3">
        <span className="text-[15px] font-semibold text-[var(--text)]">
          第 <span className="text-[var(--accent)] tabular-nums">{weekNum}</span> 周
        </span>
        <button
          onClick={onJumpToToday}
          className="px-3 py-1 rounded-tag text-[12px] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
        >
          回到本周
        </button>
      </div>

      <button
        onClick={onNext}
        disabled={weekNum >= semesterTotalWeeks}
        className="w-9 h-9 flex items-center justify-center rounded-btn hover:bg-[var(--surface-2)] text-[var(--text-muted)] disabled:opacity-30"
        aria-label="下一周"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  )
}
