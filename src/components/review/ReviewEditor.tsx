import { useEffect, useId, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { db, type Review, type ReviewPeriod } from '@/db/schema'
import { formatRangeLabel, rangeFromStart } from '@/lib/review'

interface ReviewEditorProps {
  open: boolean
  onClose: () => void
  period: ReviewPeriod
  startDate: string
  endDate: string
  /** 编辑模式传入，新建模式不传 */
  review?: Review
  /** 新建模式带统计的初始内容 */
  defaultContent?: string
}

export function ReviewEditor({
  open,
  onClose,
  period,
  startDate,
  endDate,
  review,
  defaultContent,
}: ReviewEditorProps) {
  const isEdit = !!review
  const contentId = useId()
  const [content, setContent] = useState('')
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // 打开时填充/重置，defaultContent 在打开期间保持稳定
  useEffect(() => {
    if (!open) return
    setContent(review?.content ?? defaultContent ?? '')
  }, [open, review, defaultContent])

  async function handleSave() {
    if (!content.trim()) return
    setSaving(true)
    const now = new Date().toISOString()
    const data = {
      period,
      startDate,
      endDate,
      content: content.trim(),
      createdAt: review?.createdAt ?? now,
      updatedAt: now,
    }
    try {
      if (review?.id) {
        await db.reviews.update(review.id, data)
      } else {
        // 同一周期只保留一篇，编辑器打开期间若已存在则改为更新
        const existing = await db.reviews
          .where('[period+startDate]')
          .equals([period, startDate])
          .first()
        if (existing?.id) {
          await db.reviews.update(existing.id, data)
        } else {
          await db.reviews.add(data)
        }
      }
    } finally {
      setSaving(false)
      onClose()
    }
  }

  async function handleDelete() {
    if (!review?.id) return
    await db.reviews.delete(review.id)
    setConfirmOpen(false)
    onClose()
  }

  const rangeLabel = startDate
    ? formatRangeLabel(period, rangeFromStart(period, startDate))
    : ''
  const title = `${isEdit ? '编辑' : '写'}${period === 'week' ? '周总结' : '月总结'}`

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={title}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose} className="flex-shrink-0">
              取消
            </Button>
            {isEdit && (
              <Button
                variant="danger"
                size="md"
                onClick={() => setConfirmOpen(true)}
                className="flex-shrink-0"
              >
                删除
              </Button>
            )}
            <Button onClick={handleSave} disabled={!content.trim() || saving} className="flex-1">
              {saving ? '保存中…' : '保存'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="px-3 py-2 rounded-btn bg-[var(--surface-2)] text-[13px] text-[var(--text-muted)]">
            {rangeLabel}
          </div>

          <div>
            <label
              htmlFor={contentId}
              className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5"
            >
              {period === 'week' ? '这周' : '这个月'}过得怎么样
            </label>
            <textarea
              id={contentId}
              name="reviewContent"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={14}
              placeholder="回顾完成的事、遇到的问题，以及下一阶段的重点…"
              className="w-full px-3 py-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] resize-none leading-relaxed"
            />
            <p className="text-[11px] text-[var(--text-faint)] mt-1">
              已自动带上本期的待办、专注和日记统计，可以按自己的习惯修改。
            </p>
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        title="删除这篇总结？"
        description="删除后无法恢复。"
        confirmLabel="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
