import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { DiaryEditor } from '@/components/diary/DiaryEditor'
import { useDiaries } from '@/db/repositories/queries'
import { todayStr, weekdayName } from '@/lib/date'
import type { Diary } from '@/db/schema'

const MOOD_COLORS: Record<Diary['mood'], string> = {
  1: '#ef4444',
  2: '#f97316',
  3: '#64748b',
  4: '#22c55e',
  5: '#0ea5e9',
}

const MOOD_LABELS: Record<Diary['mood'], string> = {
  1: '很差',
  2: '低落',
  3: '一般',
  4: '不错',
  5: '很好',
}

export default function Diary() {
  const diaries = useDiaries()
  const [editor, setEditor] = useState<{ diary?: Diary } | null>(null)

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

  const today = todayStr()

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">日记</h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-0.5">每天写一点，留下今天的痕迹</p>
        </div>
        <Button
          onClick={() => setEditor({})}
          className="flex-shrink-0"
        >
          <Plus size={16} className="mr-1" aria-hidden="true" />
          写日记
        </Button>
      </div>

      {!diaries || diaries.length === 0 ? (
        <div className="rounded-card bg-surface border border-[var(--border)]">
          <EmptyState
            title="还没有日记"
            description="点右上角写第一篇吧"
          />
        </div>
      ) : (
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
                    onEdit={() => setEditor({ diary: d })}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <DiaryEditor
        open={editor !== null}
        onClose={() => setEditor(null)}
        diary={editor?.diary}
        defaultDate={today}
      />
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
