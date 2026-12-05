import { useMemo, useState } from 'react'
import { CalendarClock, ChevronRight, Plus } from 'lucide-react'
import { useCountdowns } from '@/db/repositories/queries'
import { daysUntil, resolveCountdownDate } from '@/lib/countdown'
import { todayStr } from '@/lib/date'
import { CountdownEditor } from '@/components/countdown/CountdownEditor'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { usePlatform } from '@/hooks/usePlatform'
import type { Countdown as CountdownRecord } from '@/db/schema'

type Item = CountdownRecord & { days: number }
type EditorMode = null | { kind: 'new' } | { kind: 'edit'; target: CountdownRecord }

export default function Countdown() {
  const platform = usePlatform()
  const countdowns = useCountdowns()
  const [editorMode, setEditorMode] = useState<EditorMode>(null)
  const editorOpen = editorMode !== null
  const editTarget = editorMode?.kind === 'edit' ? editorMode.target : undefined

  const items = useMemo<Item[]>(
    () => (countdowns ?? []).map((c) => ({ ...c, days: daysUntil(c.date, c.repeatYearly) })),
    [countdowns]
  )

  const upcoming = useMemo(
    () => items.filter((i) => i.days >= 0).sort((a, b) => a.days - b.days),
    [items]
  )
  const past = useMemo(
    () => items.filter((i) => i.days < 0).sort((a, b) => b.days - a.days),
    [items]
  )

  const listClass = platform === 'desktop' ? 'grid grid-cols-2 gap-3' : 'space-y-3'
  const openEdit = (target: CountdownRecord) => setEditorMode({ kind: 'edit', target })

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-[var(--text)]">倒数日</h1>
          <p className="text-[13px] text-[var(--text-muted)] mt-0.5">考试、截止日期、生日</p>
        </div>
        <Button
          onClick={() => setEditorMode({ kind: 'new' })}
          className="gap-2 shrink-0"
        >
          <Plus size={18} aria-hidden="true" />
          新建
        </Button>
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={<CalendarClock size={48} strokeWidth={1.5} />}
          title="还没有倒数日"
          description="记下重要的日子，每天打开就能看到还剩多少天"
          action={
            <Button variant="secondary" size="sm" onClick={() => setEditorMode({ kind: 'new' })}>
              新建倒数日
            </Button>
          }
        />
      ) : (
        <>
          {upcoming.length > 0 && (
            <section>
              <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase mb-2">
                接下来
              </h2>
              <div className={listClass}>
                {upcoming.map((item) => (
                  <CountdownCard key={item.id} item={item} onClick={() => openEdit(item)} />
                ))}
              </div>
            </section>
          )}

          {past.length > 0 && (
            <section>
              <h2 className="text-[13px] font-semibold tracking-[0.04em] text-[var(--text-muted)] uppercase mb-2">
                已过去
              </h2>
              <div className={listClass}>
                {past.map((item) => (
                  <CountdownCard key={item.id} item={item} onClick={() => openEdit(item)} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <CountdownEditor
        open={editorOpen}
        onClose={() => setEditorMode(null)}
        countdown={editTarget}
        defaultDate={todayStr()}
      />
    </div>
  )
}

function CountdownCard({ item, onClick }: { item: Item; onClick: () => void }) {
  const isPast = item.days < 0
  const isUrgent = !isPast && item.days <= 7
  const unit = item.days === 0 ? '今天' : item.days > 0 ? '天后' : '天前'

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        'w-full text-left rounded-card border bg-surface p-4 flex items-center gap-4 transition-colors',
        'border-[var(--border)] hover:border-[var(--accent)]',
        isPast ? 'opacity-65' : '',
      ].join(' ')}
    >
      <div className="w-[62px] shrink-0 text-center">
        <div
          className={[
            'text-[26px] font-bold tabular-nums leading-none',
            isPast
              ? 'text-[var(--text-faint)]'
              : isUrgent
                ? 'text-[var(--danger)]'
                : 'text-[var(--accent)]',
          ].join(' ')}
        >
          {Math.abs(item.days)}
        </div>
        <div className="text-[11px] text-[var(--text-muted)] mt-1">{unit}</div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="font-semibold text-[15px] text-[var(--text)] truncate">{item.title}</div>
        <div className="text-[12px] text-[var(--text-muted)] mt-0.5 truncate">
          {formatTargetDate(item.date, item.repeatYearly)}
          {item.repeatYearly && ' · 每年重复'}
        </div>
        {item.note && (
          <div className="text-[12px] text-[var(--text-faint)] mt-1 truncate">{item.note}</div>
        )}
      </div>

      <ChevronRight size={16} className="shrink-0 text-[var(--text-faint)]" aria-hidden="true" />
    </button>
  )
}

/** 每年重复显示下一次的月日，一次性事件显示完整年月日 */
function formatTargetDate(dateStr: string, repeatYearly: boolean): string {
  const target = resolveCountdownDate(dateStr, repeatYearly)
  const text = `${target.getMonth() + 1}月${target.getDate()}日`
  return repeatYearly ? `每年 ${text}` : `${target.getFullYear()}年${text}`
}
