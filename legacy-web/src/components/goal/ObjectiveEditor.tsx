import { useEffect, useId, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { db, type KeyResult, type Objective, type OkrPeriodType, type Semester } from '@/db/schema'
import { OKR_PERIOD_TYPES, formatShortRange, quarterRange, semesterRange } from '@/lib/okr'
import { todayStr } from '@/lib/date'
import { usePlatform } from '@/hooks/usePlatform'

interface ObjectiveEditorProps {
  open: boolean
  onClose: () => void
  /** 编辑模式传入，新建模式不传 */
  objective?: Objective
  /** 该目标下已有的关键结果，新建时传空数组 */
  krs?: KeyResult[]
  /** 当前学期，用于「跟随学期」周期 */
  semester?: Semester
}

/** 编辑器里的 KR 草稿：数值用字符串保存，允许输入过程为空 */
interface DraftKr {
  key: string
  id?: number
  title: string
  startValue: string
  targetValue: string
  currentValue: number
  unit: string
}

let draftSeq = 0
function newDraft(): DraftKr {
  draftSeq += 1
  return {
    key: `new-${draftSeq}`,
    title: '',
    startValue: '0',
    targetValue: '100',
    currentValue: 0,
    unit: '',
  }
}

export function ObjectiveEditor({ open, onClose, objective, krs = [], semester }: ObjectiveEditorProps) {
  const platform = usePlatform()
  const baseId = useId()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [periodType, setPeriodType] = useState<OkrPeriodType>('semester')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [draftKrs, setDraftKrs] = useState<DraftKr[]>([])
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const today = todayStr()
  const semesterDateRange = semesterRange(semester)
  const quarter = quarterRange(today)

  // 打开时填充或重置表单；krs 与 semester 来自实时查询，编辑期间不会变
  useEffect(() => {
    if (!open) return
    setError(null)
    setSaving(false)
    const range = semesterRange(semester)
    const currentQuarter = quarterRange(todayStr())
    if (objective) {
      setTitle(objective.title)
      setDescription(objective.description ?? '')
      setPeriodType(objective.periodType)
      setStart(objective.startDate)
      setEnd(objective.endDate)
      setDraftKrs(krs.map((kr) => ({
        key: `kr-${kr.id}`,
        id: kr.id,
        title: kr.title,
        startValue: String(kr.startValue),
        targetValue: String(kr.targetValue),
        currentValue: kr.currentValue,
        unit: kr.unit ?? '',
      })))
    } else {
      setTitle('')
      setDescription('')
      setPeriodType(range ? 'semester' : 'quarter')
      setStart(range ? range.start : currentQuarter.start)
      setEnd(range ? range.end : currentQuarter.end)
      setDraftKrs([newDraft()])
    }
  }, [open, objective, krs, semester])

  if (!open) return null

  /** 切换周期方式时同步起止日期 */
  function handlePeriodType(next: OkrPeriodType) {
    setPeriodType(next)
    if (next === 'semester' && semesterDateRange) {
      setStart(semesterDateRange.start)
      setEnd(semesterDateRange.end)
    } else if (next === 'quarter') {
      setStart(quarter.start)
      setEnd(quarter.end)
    }
  }

  function updateDraft(key: string, patch: Partial<DraftKr>) {
    setDraftKrs((prev) => prev.map((kr) => (kr.key === key ? { ...kr, ...patch } : kr)))
  }

  function removeDraft(key: string) {
    setDraftKrs((prev) => (prev.length <= 1 ? prev : prev.filter((kr) => kr.key !== key)))
  }

  /** 校验并整理保存数据；返回 null 表示校验未通过 */
  function collectPayload() {
    if (!title.trim()) {
      setError('给目标起个名字')
      return null
    }
    if (periodType === 'semester' && !semesterDateRange) {
      setError('还没设置学期，先去课表设置开学时间')
      return null
    }
    if (!start || !end || end < start) {
      setError('结束日期要晚于开始日期')
      return null
    }
    const rows: Omit<KeyResult, 'id' | 'objectiveId' | 'createdAt' | 'updatedAt'>[] = []
    for (const draft of draftKrs) {
      if (!draft.title.trim()) {
        setError('关键结果不能为空')
        return null
      }
      const startValue = Number(draft.startValue)
      const targetValue = Number(draft.targetValue)
      if (!Number.isFinite(startValue) || !Number.isFinite(targetValue)) {
        setError('关键结果的起始值和目标值要填数字')
        return null
      }
      if (startValue === targetValue) {
        setError('关键结果的起始值和目标值不能相同')
        return null
      }
      rows.push({
        title: draft.title.trim(),
        startValue,
        targetValue,
        currentValue: draft.currentValue,
        unit: draft.unit.trim() || undefined,
      })
    }
    return {
      objective: {
        title: title.trim(),
        description: description.trim() || undefined,
        periodType,
        startDate: start,
        endDate: end,
      },
      krs: rows,
    }
  }

  async function handleSave() {
    const payload = collectPayload()
    if (!payload || saving) return
    setError(null)
    setSaving(true)
    const now = new Date().toISOString()
    try {
      if (objective?.id) {
        await db.objectives.update(objective.id, { ...payload.objective, updatedAt: now })
        const keptIds = new Set(payload.krs.map((_, index) => draftKrs[index].id).filter(Boolean))
        for (const old of krs) {
          if (old.id && !keptIds.has(old.id)) await db.keyResults.delete(old.id)
        }
        for (let i = 0; i < payload.krs.length; i++) {
          const draftId = draftKrs[i].id
          if (draftId) {
            await db.keyResults.update(draftId, { ...payload.krs[i], updatedAt: now })
          } else {
            await db.keyResults.add({ ...payload.krs[i], objectiveId: objective.id, createdAt: now, updatedAt: now })
          }
        }
      } else {
        const objectiveId = await db.objectives.add({ ...payload.objective, createdAt: now, updatedAt: now })
        await db.keyResults.bulkAdd(
          payload.krs.map((kr) => ({ ...kr, objectiveId, createdAt: now, updatedAt: now })),
        )
      }
      onClose()
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!objective?.id) return
    await db.keyResults.where('objectiveId').equals(objective.id).delete()
    await db.objectives.delete(objective.id)
    setConfirmOpen(false)
    onClose()
  }

  const canEditDates = periodType === 'custom'
  const periodHint = periodType === 'semester'
    ? (semesterDateRange ? `随学期自动取：${formatShortRange(start || today, end || today)}` : '还没设置学期，先去课表设置开学时间')
    : periodType === 'quarter'
      ? `当前季度：${quarter.label}`
      : '自己选开始和结束日期'

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={objective ? '编辑目标' : '新建目标'}
        footer={
          <div className="space-y-2">
            {error && <p className="text-[12px] text-[var(--danger)]">{error}</p>}
            <div className="flex gap-2">
              <Button variant="secondary" onClick={onClose} className="flex-shrink-0">取消</Button>
              {objective && (
                <Button variant="danger" onClick={() => setConfirmOpen(true)} className="flex-shrink-0">删除</Button>
              )}
              <Button onClick={handleSave} disabled={!title.trim() || saving} className="flex-1">
                {saving ? '保存中…' : '保存'}
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {/* 目标 */}
          <div>
            <label htmlFor={`${baseId}-title`} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              目标 O
            </label>
            <input
              id={`${baseId}-title`}
              name="objectiveTitle"
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="如：这学期把数据结构学到能写项目"
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
              autoFocus={platform === 'desktop'}
            />
          </div>

          <div>
            <label htmlFor={`${baseId}-desc`} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              为什么想做成（可空）
            </label>
            <textarea
              id={`${baseId}-desc`}
              name="objectiveDescription"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="写一句动机，之后回看更容易坚持"
              className="w-full px-3 py-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[14px] resize-none leading-relaxed"
            />
          </div>

          {/* 周期 */}
          <div>
            <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">周期</span>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="目标周期方式">
              {OKR_PERIOD_TYPES.map((item) => (
                <button
                  key={item.v}
                  type="button"
                  onClick={() => handlePeriodType(item.v)}
                  aria-pressed={periodType === item.v}
                  className={[
                    'h-10 rounded-btn text-[14px] font-medium transition-colors',
                    periodType === item.v
                      ? 'bg-[var(--accent)] text-[var(--surface)]'
                      : 'bg-[var(--surface-2)] text-[var(--text-muted)]',
                  ].join(' ')}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-faint)] mt-2">{periodHint}</p>

            <div className="grid grid-cols-2 gap-2 mt-2">
              <div>
                <label htmlFor={`${baseId}-start`} className="block text-[11px] text-[var(--text-muted)] mb-1">开始</label>
                <input
                  id={`${baseId}-start`}
                  type="date"
                  value={start}
                  readOnly={!canEditDates}
                  onChange={(e) => { if (e.target.value) setStart(e.target.value) }}
                  className={[
                    'w-full h-10 px-2 rounded-input border border-transparent outline-none text-[13px] tabular-nums',
                    canEditDates ? 'bg-[var(--surface-2)] focus:border-[var(--accent)]' : 'bg-[var(--surface-2)] opacity-70',
                  ].join(' ')}
                />
              </div>
              <div>
                <label htmlFor={`${baseId}-end`} className="block text-[11px] text-[var(--text-muted)] mb-1">结束</label>
                <input
                  id={`${baseId}-end`}
                  type="date"
                  value={end}
                  readOnly={!canEditDates}
                  onChange={(e) => { if (e.target.value) setEnd(e.target.value) }}
                  className={[
                    'w-full h-10 px-2 rounded-input border border-transparent outline-none text-[13px] tabular-nums',
                    canEditDates ? 'bg-[var(--surface-2)] focus:border-[var(--accent)]' : 'bg-[var(--surface-2)] opacity-70',
                  ].join(' ')}
                />
              </div>
            </div>
          </div>

          {/* 关键结果 */}
          <div className="border-t border-[var(--border)] pt-3">
            <div className="flex items-baseline justify-between mb-2">
              <span className="text-[13px] font-semibold text-[var(--text)]">关键结果 KR</span>
              <span className="text-[11px] text-[var(--text-faint)]">2-3 条最好，要能量化</span>
            </div>

            <div className="space-y-2">
              {draftKrs.map((draft, index) => (
                <div key={draft.key} className="rounded-btn bg-[var(--surface-2)] p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="w-5 shrink-0 text-[12px] text-[var(--text-faint)] tabular-nums">{index + 1}</span>
                    <input
                      aria-label={`第 ${index + 1} 条关键结果`}
                      autoComplete="off"
                      value={draft.title}
                      onChange={(e) => updateDraft(draft.key, { title: e.target.value })}
                      placeholder="如：刷完 300 道数据结构习题"
                      className="flex-1 min-w-0 h-9 px-2.5 rounded-btn bg-surface border border-transparent focus:border-[var(--accent)] outline-none text-[14px]"
                    />
                    <button
                      type="button"
                      onClick={() => removeDraft(draft.key)}
                      disabled={draftKrs.length <= 1}
                      aria-label={`删除第 ${index + 1} 条关键结果`}
                      className="w-8 h-8 shrink-0 rounded-btn flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--danger)] disabled:opacity-30 transition-colors"
                    >
                      <Minus size={15} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label htmlFor={`${draft.key}-start`} className="block text-[11px] text-[var(--text-faint)] mb-1">起始值</label>
                      <input
                        id={`${draft.key}-start`}
                        type="number"
                        inputMode="decimal"
                        value={draft.startValue}
                        onChange={(e) => updateDraft(draft.key, { startValue: e.target.value })}
                        className="w-full h-9 px-2 rounded-btn bg-surface border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor={`${draft.key}-target`} className="block text-[11px] text-[var(--text-faint)] mb-1">目标值</label>
                      <input
                        id={`${draft.key}-target`}
                        type="number"
                        inputMode="decimal"
                        value={draft.targetValue}
                        onChange={(e) => updateDraft(draft.key, { targetValue: e.target.value })}
                        className="w-full h-9 px-2 rounded-btn bg-surface border border-transparent focus:border-[var(--accent)] outline-none text-[13px] tabular-nums"
                      />
                    </div>
                    <div>
                      <label htmlFor={`${draft.key}-unit`} className="block text-[11px] text-[var(--text-faint)] mb-1">单位</label>
                      <input
                        id={`${draft.key}-unit`}
                        autoComplete="off"
                        value={draft.unit}
                        onChange={(e) => updateDraft(draft.key, { unit: e.target.value })}
                        placeholder="道 / 小时"
                        className="w-full h-9 px-2 rounded-btn bg-surface border border-transparent focus:border-[var(--accent)] outline-none text-[13px]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDraftKrs((prev) => [...prev, newDraft()])}
              className="w-full mt-2 gap-1.5"
              disabled={draftKrs.length >= 8}
            >
              <Plus size={15} aria-hidden="true" />
              添加关键结果
            </Button>
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        title="删除这个目标？"
        description="目标下的全部关键结果也会一并删除，无法恢复。"
        confirmLabel="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
