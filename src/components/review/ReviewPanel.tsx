import {
  BookText,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Target,
  Timer,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import type { Review, ReviewPeriod } from '@/db/schema'
import {
  formatMinutes,
  formatRangeLabel,
  rangeFromStart,
  type DateRange,
  type ReviewStats,
} from '@/lib/review'

interface ReviewPanelProps {
  period: ReviewPeriod
  range: DateRange
  isCurrent: boolean
  canGoNext: boolean
  stats: ReviewStats
  currentReview?: Review
  pastReviews: Review[]
  onPrev: () => void
  onNext: () => void
  onThisPeriod: () => void
  onWrite: () => void
  onEditCurrent: () => void
  onEditPast: (review: Review) => void
}

export function ReviewPanel({
  period,
  range,
  isCurrent,
  canGoNext,
  stats,
  currentReview,
  pastReviews,
  onPrev,
  onNext,
  onThisPeriod,
  onWrite,
  onEditCurrent,
  onEditPast,
}: ReviewPanelProps) {
  const unit = period === 'week' ? '本周' : '本月'
  const moodHint = stats.moodAvg === null
    ? `${unit}还没有日记`
    : `平均心情 ${stats.moodAvg.toFixed(1)}`

  return (
    <div className="space-y-5">
      {/* 周期切换 */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onPrev}
          aria-label={period === 'week' ? '上一周' : '上个月'}
          className="w-9 h-9 flex items-center justify-center rounded-btn hover:bg-[var(--surface-2)] text-[var(--text-muted)]"
        >
          <ChevronLeft size={20} />
        </button>

        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[15px] font-semibold text-[var(--text)] truncate">
            {formatRangeLabel(period, range)}
          </span>
          {isCurrent ? (
            <span className="flex-shrink-0 text-[11px] px-1.5 py-0.5 rounded-tag bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
              {unit}
            </span>
          ) : (
            <button
              type="button"
              onClick={onThisPeriod}
              className="flex-shrink-0 px-2 py-0.5 rounded-tag text-[11px] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--accent)] transition-colors"
            >
              回到{unit}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onNext}
          disabled={!canGoNext}
          aria-label={period === 'week' ? '下一周' : '下个月'}
          className="w-9 h-9 flex items-center justify-center rounded-btn hover:bg-[var(--surface-2)] text-[var(--text-muted)] disabled:opacity-30"
        >
          <ChevronRight size={20} />
        </button>
      </div>

      {/* 自动统计 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          icon={<CheckSquare size={15} />}
          label="完成待办"
          value={String(stats.doneTodos)}
          unit="项"
        />
        <StatCard
          icon={<Timer size={15} />}
          label="专注"
          value={formatMinutes(stats.focusMinutes)}
          hint={`${stats.focusCount} 次`}
        />
        <StatCard
          icon={<Target size={15} />}
          label="目标打卡"
          value={String(stats.checkins)}
          unit="次"
        />
        <StatCard
          icon={<BookText size={15} />}
          label="日记"
          value={String(stats.diaryCount)}
          unit="篇"
          hint={moodHint}
        />
      </div>

      {/* 本期总结 */}
      <section className="rounded-card border border-[var(--border)] bg-surface p-5">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h2 className="font-semibold text-[var(--text)]">
              {unit}总结
            </h2>
            <p className="text-[12px] text-[var(--text-muted)] mt-0.5">
              {formatRangeLabel(period, range)}
            </p>
          </div>
          {currentReview && (
            <Button variant="secondary" size="sm" onClick={onEditCurrent} className="gap-1.5 flex-shrink-0">
              <Pencil size={14} aria-hidden="true" />
              编辑
            </Button>
          )}
        </div>

        {currentReview ? (
          <p className="text-[14px] text-[var(--text)] leading-relaxed whitespace-pre-wrap">
            {currentReview.content}
          </p>
        ) : (
          <div className="py-8 text-center">
            <p className="text-[15px] font-medium text-[var(--text)]">这一期还没有总结</p>
            <p className="text-[13px] text-[var(--text-muted)] mt-1">
              统计已经准备好了，点下面开始写
            </p>
            <Button size="sm" onClick={onWrite} className="mt-4 gap-1.5">
              <Plus size={15} aria-hidden="true" />
              写{period === 'week' ? '周' : '月'}总结
            </Button>
          </div>
        )}
      </section>

      {/* 往期总结 */}
      {pastReviews.length > 0 && (
        <section>
          <h2 className="text-[13px] font-semibold text-[var(--text-muted)] mb-3 pl-1">
            往期{period === 'week' ? '周总结' : '月总结'}
          </h2>
          <div className="space-y-3">
            {pastReviews.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onEditPast(item)}
                className="w-full text-left rounded-card bg-surface border border-[var(--border)] p-4 hover:border-[var(--accent)] transition-colors"
              >
                <div className="flex items-center justify-between gap-3 mb-1.5">
                  <span className="text-[13px] font-semibold text-[var(--text)]">
                    {formatRangeLabel(item.period, rangeFromStart(item.period, item.startDate))}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] tabular-nums flex-shrink-0">
                    {item.updatedAt.slice(0, 10)}
                  </span>
                </div>
                <p className="text-[14px] text-[var(--text-muted)] leading-relaxed line-clamp-2 whitespace-pre-wrap">
                  {item.content}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

function StatCard({
  icon,
  label,
  value,
  unit,
  hint,
}: {
  icon: ReactNode
  label: string
  value: string
  unit?: string
  hint?: string
}) {
  return (
    <div className="rounded-card border border-[var(--border)] bg-surface p-4">
      <div className="flex items-center gap-1.5 text-[12px] text-[var(--text-muted)]">
        <span className="text-[var(--accent)]" aria-hidden="true">{icon}</span>
        <span>{label}</span>
      </div>
      <div className="mt-2 text-[17px] font-bold text-[var(--text)] tabular-nums truncate">
        {value}
        {unit && (
          <span className="ml-1 text-[12px] font-medium text-[var(--text-muted)]">{unit}</span>
        )}
      </div>
      {hint && (
        <div className="text-[11px] text-[var(--text-faint)] mt-0.5 truncate">{hint}</div>
      )}
    </div>
  )
}
