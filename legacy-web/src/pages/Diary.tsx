import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { DiaryEditor } from '@/components/diary/DiaryEditor'
import { ReviewPanel } from '@/components/review/ReviewPanel'
import { ReviewEditor } from '@/components/review/ReviewEditor'
import {
  useDiaries,
  useReviewByRange,
  useReviews,
  useReviewSourceData,
} from '@/db/repositories/queries'
import {
  buildReviewStats,
  buildReviewTemplate,
  rangeOf,
  shiftPeriodDate,
  startOfPeriod,
} from '@/lib/review'
import { todayStr, weekdayName } from '@/lib/date'
import type { Diary, Review, ReviewPeriod } from '@/db/schema'

type PageTab = 'diary' | 'week' | 'month'

interface ReviewEditorState {
  period: ReviewPeriod
  startDate: string
  endDate: string
  review?: Review
  defaultContent?: string
}

// 情绪色同样走低饱和路线，白字对比度均 ≥ 4.5:1
const MOOD_COLORS: Record<Diary['mood'], string> = {
  1: '#9B4A42',
  2: '#A8623C',
  3: '#6E6C65',
  4: '#3F6B58',
  5: '#56738D',
}

const MOOD_LABELS: Record<Diary['mood'], string> = {
  1: '很差',
  2: '低落',
  3: '一般',
  4: '不错',
  5: '很好',
}

export default function DiaryPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab: PageTab = tabParam === 'week' || tabParam === 'month' ? tabParam : 'diary'
  const period: ReviewPeriod = tab === 'month' ? 'month' : 'week'
  const today = todayStr()

  const diaries = useDiaries()
  const [diaryEditor, setDiaryEditor] = useState<{ diary?: Diary } | null>(null)

  // 总结：保留当前查看的那一天，切换周/月时都以它为基准，避免来回切换跳到上个月
  const [anchor, setAnchor] = useState(today)
  const range = useMemo(() => rangeOf(period, anchor), [period, anchor])
  const currentStart = startOfPeriod(period, today)
  const isCurrent = range.start === currentStart

  const currentReview = useReviewByRange(period, range.start)
  const reviews = useReviews(period)
  const source = useReviewSourceData()
  const stats = useMemo(() => {
    if (!source) {
      return buildReviewStats({ todos: [], pomodoros: [], checkins: [], diaries: [], range })
    }
    return buildReviewStats({ ...source, range })
  }, [source, range])

  const [reviewEditor, setReviewEditor] = useState<ReviewEditorState | null>(null)
  const pastReviews = (reviews ?? []).filter((r) => r.startDate !== range.start)

  function switchTab(next: PageTab) {
    if (next === tab) return
    setSearchParams(next === 'diary' ? {} : { tab: next }, { replace: true })
  }

  function openCurrentReview() {
    setReviewEditor({
      period,
      startDate: range.start,
      endDate: range.end,
      review: currentReview,
      defaultContent: buildReviewTemplate(period, stats),
    })
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">日记与总结</h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
            写日记记录当下，写总结回看一段时间的收获
          </p>
        </div>
        <Button
          onClick={() => (tab === 'diary' ? setDiaryEditor({}) : openCurrentReview())}
          className="flex-shrink-0"
        >
          <Plus size={16} className="mr-1" aria-hidden="true" />
          {tab === 'diary' ? '写日记' : '写总结'}
        </Button>
      </div>

      {/* 页内切换：日记 / 周总结 / 月总结 */}
      <div className="flex p-0.5 rounded-btn bg-[var(--surface-2)] w-fit" role="group" aria-label="页面切换">
        {([
          { v: 'diary' as PageTab, label: '日记' },
          { v: 'week' as PageTab, label: '周总结' },
          { v: 'month' as PageTab, label: '月总结' },
        ]).map((item) => (
          <button
            key={item.v}
            type="button"
            onClick={() => switchTab(item.v)}
            aria-pressed={tab === item.v}
            className={[
              'h-8 px-4 rounded-[10px] text-[13px] font-medium transition-colors',
              tab === item.v
                ? 'bg-surface text-[var(--accent)] shadow-sm'
                : 'text-[var(--text-muted)] hover:text-[var(--text)]',
            ].join(' ')}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'diary' ? (
        <DiarySection
          diaries={diaries}
          today={today}
          onEdit={(diary) => setDiaryEditor({ diary })}
        />
      ) : (
        <ReviewPanel
          period={period}
          range={range}
          isCurrent={isCurrent}
          canGoNext={range.start < currentStart}
          stats={stats}
          currentReview={currentReview}
          pastReviews={pastReviews}
          onPrev={() => setAnchor(shiftPeriodDate(period, anchor, -1))}
          onNext={() => setAnchor(shiftPeriodDate(period, anchor, 1))}
          onThisPeriod={() => setAnchor(today)}
          onWrite={openCurrentReview}
          onEditCurrent={openCurrentReview}
          onEditPast={(review) =>
            setReviewEditor({
              period: review.period,
              startDate: review.startDate,
              endDate: review.endDate,
              review,
            })
          }
        />
      )}

      <DiaryEditor
        open={diaryEditor !== null}
        onClose={() => setDiaryEditor(null)}
        diary={diaryEditor?.diary}
        defaultDate={today}
      />

      <ReviewEditor
        open={reviewEditor !== null}
        onClose={() => setReviewEditor(null)}
        period={reviewEditor?.period ?? period}
        startDate={reviewEditor?.startDate ?? range.start}
        endDate={reviewEditor?.endDate ?? range.end}
        review={reviewEditor?.review}
        defaultContent={reviewEditor?.defaultContent}
      />
    </div>
  )
}

function DiarySection({
  diaries,
  today,
  onEdit,
}: {
  diaries: Diary[] | undefined
  today: string
  onEdit: (diary: Diary) => void
}) {
  // 按月份分组
  const grouped = useMemo(() => {
    const groups = new Map<string, Diary[]>()
    for (const d of diaries ?? []) {
      const monthKey = d.date.slice(0, 7) // YYYY-MM
      if (!groups.has(monthKey)) groups.set(monthKey, [])
      groups.get(monthKey)!.push(d)
    }
    // 月份倒序
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [diaries])

  if (!diaries || diaries.length === 0) {
    return (
      <div className="rounded-card bg-surface border border-[var(--border)]">
        <EmptyState title="还没有日记" description="点右上角写第一篇吧" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {grouped.map(([month, list]) => (
        <section key={month}>
          <div className="text-[12px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase mb-3 pl-1">
            {formatMonth(month)}
          </div>
          <div className="space-y-3">
            {list.map((d) => (
              <DiaryCard
                key={d.id}
                diary={d}
                isToday={d.date === today}
                onEdit={() => onEdit(d)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function DiaryCard({
  diary,
  isToday,
  onEdit,
}: {
  diary: Diary
  isToday: boolean
  onEdit: () => void
}) {
  const moodColor = MOOD_COLORS[diary.mood]
  const moodLabel = MOOD_LABELS[diary.mood]
  const displayDate = new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
  }).format(new Date(diary.date))

  return (
    <button
      type="button"
      onClick={onEdit}
      className="w-full text-left rounded-card bg-surface border border-[var(--border)] p-4 hover:border-[var(--accent)] transition-colors"
    >
      <div className="flex items-start gap-3">
        {/* 心情圆点 + 日期 */}
        <div className="flex-shrink-0 w-12 text-center">
          <div
            className="w-8 h-8 rounded-full mx-auto flex items-center justify-center text-[11px] font-bold text-white"
            style={{ backgroundColor: moodColor }}
            aria-label={moodLabel}
            title={moodLabel}
          >
            {diary.mood}
          </div>
          <div className="text-[11px] text-[var(--text-muted)] mt-1 tabular-nums">
            {diary.date.slice(8, 10)}
          </div>
        </div>

        {/* 内容 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-[13px] font-semibold text-[var(--text)]">
              {displayDate}
            </span>
            <span className="text-[11px] text-[var(--text-muted)]">
              {weekdayName(diary.date)}
            </span>
            {isToday && (
              <span className="text-[10px] px-1.5 py-0.5 rounded-tag bg-[var(--accent-soft)] text-[var(--accent)] font-medium">
                今天
              </span>
            )}
          </div>
          <p className="text-[14px] text-[var(--text-muted)] leading-relaxed line-clamp-3 whitespace-pre-wrap">
            {diary.content}
          </p>
        </div>
      </div>
    </button>
  )
}

/** YYYY-MM → 「2026 年 12 月」 */
function formatMonth(key: string): string {
  const [y, m] = key.split('-')
  return `${y} 年 ${Number(m)} 月`
}
