import { ChevronLeft, ChevronRight } from 'lucide-react'

interface WeekSwitcherProps {
  weekNum: number
  semesterTotalWeeks: number
  /** 当前就停在本周时，不显示「回到本周」 */
  isCurrentWeek?: boolean
  canPrev?: boolean
  canNext?: boolean
  onPrev: () => void
  onNext: () => void
  onJumpToToday: () => void
}

export function WeekSwitcher({
  weekNum,
  semesterTotalWeeks,
  isCurrentWeek = false,
  canPrev = weekNum > 1,
  canNext = weekNum < semesterTotalWeeks,
  onPrev,
  onNext,
  onJumpToToday,
}: WeekSwitcherProps) {
  return (
    <div className="flex items-center justify-between mb-4">
      <button
        onClick={onPrev}
        disabled={!canPrev}
        className="w-10 h-10 flex items-center justify-center rounded-btn hover:bg-[var(--surface-2)] text-[var(--text-muted)] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
        aria-label="上一周"
      >
        <ChevronLeft size={20} />
      </button>

      <div className="flex items-center gap-3">
        <span className="text-[15px] font-semibold text-[var(--text)]">
          第 <span className="text-[var(--accent)] tabular-nums">{weekNum}</span> 周
        </span>
        {!isCurrentWeek && (
          <button
            onClick={onJumpToToday}
            className="px-3 py-1.5 rounded-tag text-[12px] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
          >
            回到本周
          </button>
        )}
      </div>

      <button
        onClick={onNext}
        disabled={!canNext}
        className="w-10 h-10 flex items-center justify-center rounded-btn hover:bg-[var(--surface-2)] text-[var(--text-muted)] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
        aria-label="下一周"
      >
        <ChevronRight size={20} />
      </button>
    </div>
  )
}
