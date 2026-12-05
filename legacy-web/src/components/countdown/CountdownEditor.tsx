import { useEffect, useId, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { db } from '@/db/schema'
import type { Countdown } from '@/db/schema'

interface CountdownEditorProps {
  open: boolean
  onClose: () => void
  /** 编辑模式传入，新增模式不传 */
  countdown?: Countdown
  /** 新建时预填日期 */
  defaultDate?: string
}

export function CountdownEditor({ open, onClose, countdown, defaultDate }: CountdownEditorProps) {
  const isEdit = !!countdown

  const titleId = useId()
  const dateId = useId()
  const noteId = useId()

  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [note, setNote] = useState('')
  const [repeatYearly, setRepeatYearly] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    if (countdown) {
      setTitle(countdown.title)
      setDate(countdown.date)
      setNote(countdown.note ?? '')
      setRepeatYearly(countdown.repeatYearly)
    } else {
      setTitle('')
      setDate(defaultDate ?? '')
      setNote('')
      setRepeatYearly(false)
    }
  }, [open, countdown, defaultDate])

  async function handleSave() {
    if (!title.trim() || !date) return
    setSaving(true)
    const now = new Date().toISOString()
    const data: Omit<Countdown, 'id'> = {
      title: title.trim(),
      date,
      note: note.trim() || undefined,
      repeatYearly,
      createdAt: countdown?.createdAt ?? now,
      updatedAt: now,
    }
    try {
      if (countdown?.id) {
        await db.countdowns.update(countdown.id, data)
      } else {
        await db.countdowns.add(data)
      }
    } finally {
      setSaving(false)
      onClose()
    }
  }

  async function handleDelete() {
    if (!countdown?.id) return
    await db.countdowns.delete(countdown.id)
    setConfirmOpen(false)
    onClose()
  }

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={isEdit ? '编辑倒数日' : '新建倒数日'}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} className="flex-shrink-0">
              取消
            </Button>
            {isEdit && (
              <Button
                variant="danger"
                onClick={() => setConfirmOpen(true)}
                className="flex-shrink-0"
              >
                删除
              </Button>
            )}
            <Button
              onClick={handleSave}
              disabled={!title.trim() || !date || saving}
              className="flex-1"
            >
              {saving ? '保存中…' : '保存'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* 标题 */}
          <div>
            <label htmlFor={titleId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              名称
            </label>
            <input
              id={titleId}
              name="countdownTitle"
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="如：期末考试、生日…"
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
            />
          </div>

          {/* 日期 */}
          <div>
            <label htmlFor={dateId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              日期
            </label>
            <input
              id={dateId}
              name="countdownDate"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
            />
          </div>

          {/* 每年重复 */}
          <button
            type="button"
            role="switch"
            aria-checked={repeatYearly}
            onClick={() => setRepeatYearly((v) => !v)}
            className="w-full flex items-center justify-between gap-3 rounded-input bg-[var(--surface-2)] px-3 py-3 text-left"
          >
            <span>
              <span className="block text-[14px] font-medium text-[var(--text)]">每年重复</span>
              <span className="block text-[12px] text-[var(--text-muted)] mt-0.5">
                生日、纪念日等，过期后自动滚到下一次
              </span>
            </span>
            <span
              className={[
                'relative shrink-0 w-10 h-6 rounded-full transition-colors',
                repeatYearly ? 'bg-[var(--accent)]' : 'bg-[var(--border)]',
              ].join(' ')}
            >
              <span
                className={[
                  'absolute top-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform',
                  repeatYearly ? 'translate-x-[18px]' : 'translate-x-0.5',
                ].join(' ')}
              />
            </span>
          </button>

          {/* 备注 */}
          <div>
            <label htmlFor={noteId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              备注（可选）
            </label>
            <textarea
              id={noteId}
              name="countdownNote"
              autoComplete="off"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="补充说明…"
              className="w-full px-3 py-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] resize-none"
            />
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        title="删除这个倒数日？"
        description="删除后无法恢复。"
        confirmLabel="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
