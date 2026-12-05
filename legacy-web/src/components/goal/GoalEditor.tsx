import { useEffect, useId, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { db, type Goal } from '@/db/schema'
import { GOAL_PERIODS, type GoalPeriod, periodLabel } from '@/lib/goals'
import { usePlatform } from '@/hooks/usePlatform'

interface GoalEditorProps {
  open: boolean
  onClose: () => void
  /** 编辑模式传入，新建模式不传 */
  goal?: Goal
  /** 新建时默认选中的周期，跟随页面上当前的筛选 */
  defaultPeriod?: GoalPeriod
  /** 保存成功后回传周期，让页面跟着切到对应筛选，避免新建的目标"看不见" */
  onSaved?: (period: GoalPeriod) => void
}

const MAX_TARGET = 99

export function GoalEditor({ open, onClose, goal, defaultPeriod = 'day', onSaved }: GoalEditorProps) {
  const platform = usePlatform()
  const titleId = useId()

  const [title, setTitle] = useState('')
  const [period, setPeriod] = useState<GoalPeriod>('day')
  const [targetCount, setTargetCount] = useState(1)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // Sheet 打开时填充或重置表单
  useEffect(() => {
    if (!open) return
    if (goal) {
      setTitle(goal.title)
      setPeriod(goal.period)
      setTargetCount(goal.targetCount)
    } else {
      setTitle('')
      setPeriod(defaultPeriod)
      setTargetCount(1)
    }
  }, [open, goal, defaultPeriod])

  async function handleSave() {
    if (!title.trim()) return
    setSaving(true)
    const now = new Date().toISOString()
    const data = {
      title: title.trim(),
      period,
      targetCount,
      updatedAt: now,
    }
    try {
      if (goal?.id) {
        await db.goals.update(goal.id, data)
      } else {
        await db.goals.add({ ...data, createdAt: now })
      }
      onSaved?.(period)
    } finally {
      setSaving(false)
      onClose()
    }
  }

  async function handleDelete() {
    if (!goal?.id) return
    await db.goalCheckins.where('goalId').equals(goal.id).delete()
    await db.goals.delete(goal.id)
    setConfirmOpen(false)
    onClose()
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={goal ? '编辑目标' : '新建目标'}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} className="flex-shrink-0">取消</Button>
            {goal && (
              <Button variant="danger" onClick={() => setConfirmOpen(true)} className="flex-shrink-0">删除</Button>
            )}
            <Button onClick={handleSave} disabled={!title.trim() || saving} className="flex-1">
              {saving ? '保存中…' : '保存'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label htmlFor={titleId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              目标
            </label>
            <input
              id={titleId}
              name="goalTitle"
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="如：每天背 50 个单词"
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
              autoFocus={platform === 'desktop'}
            />
          </div>

          <div>
            <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">周期</span>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="目标周期">
              {GOAL_PERIODS.map((p) => (
                <button
                  key={p.v}
                  type="button"
                  onClick={() => setPeriod(p.v)}
                  aria-pressed={period === p.v}
                  className={[
                    'h-10 rounded-btn text-[14px] font-medium transition-colors',
                    period === p.v
                      ? 'bg-[var(--accent)] text-[var(--surface)]'
                      : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
                  ].join(' ')}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
              每{periodLabel(period).replace('每', '')}打卡次数
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTargetCount((n) => Math.max(1, n - 1))}
                disabled={targetCount <= 1}
                aria-label="减少次数"
                className="w-11 h-11 rounded-btn bg-[var(--surface-2)] flex items-center justify-center text-[var(--text)] disabled:opacity-40 transition-opacity"
              >
                <Minus size={18} aria-hidden="true" />
              </button>
              <span className="w-12 text-center text-[20px] font-bold tabular-nums text-[var(--text)]">
                {targetCount}
              </span>
              <button
                type="button"
                onClick={() => setTargetCount((n) => Math.min(MAX_TARGET, n + 1))}
                disabled={targetCount >= MAX_TARGET}
                aria-label="增加次数"
                className="w-11 h-11 rounded-btn bg-[var(--surface-2)] flex items-center justify-center text-[var(--text)] disabled:opacity-40 transition-opacity"
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-faint)] mt-2 leading-relaxed">
              {targetCount === 1
                ? `每个周期打卡 1 次即算完成，适合「每天读书」这类习惯`
                : `每个周期需要打满 ${targetCount} 次才算完成，可一天内多次打卡`}
            </p>
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        title="删除这个目标？"
        description="目标的全部打卡记录也会一并删除，无法恢复。"
        confirmLabel="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
