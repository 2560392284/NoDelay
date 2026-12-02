import { useEffect, useId, useState } from 'react'
import { Sheet } from '@/components/ui/Sheet'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { db, type Diary } from '@/db/schema'

interface DiaryEditorProps {
  open: boolean
  onClose: () => void
  /** 编辑模式传入，新增模式不传 */
  diary?: Diary
  /** 新增模式默认日期 */
  defaultDate?: string
}

const MOODS: { v: Diary['mood']; label: string; color: string }[] = [
  { v: 1, label: '很差', color: '#ef4444' },
  { v: 2, label: '低落', color: '#f97316' },
  { v: 3, label: '一般', color: '#64748b' },
  { v: 4, label: '不错', color: '#22c55e' },
  { v: 5, label: '很好', color: '#0ea5e9' },
]

export function DiaryEditor({ open, onClose, diary, defaultDate }: DiaryEditorProps) {
  const isEdit = !!diary

  const dateId = useId()
  const contentId = useId()

  const [date, setDate] = useState('')
  const [content, setContent] = useState('')
  const [mood, setMood] = useState<Diary['mood']>(3)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  // 打开时填充/重置表单
  useEffect(() => {
    if (!open) return
    if (diary) {
      setDate(diary.date)
      setContent(diary.content)
      setMood(diary.mood)
    } else {
      setDate(defaultDate ?? '')
      setContent('')
      setMood(3)
    }
  }, [open, diary, defaultDate])

  async function handleSave() {
    if (!date || !content.trim()) return
    setSaving(true)
    const now = new Date().toISOString()
    const data: Omit<Diary, 'id'> = {
      date,
      content: content.trim(),
      mood,
      createdAt: diary?.createdAt ?? now,
      updatedAt: now,
    }
    try {
      if (diary?.id) {
        await db.diaries.update(diary.id, data)
      } else {
        await db.diaries.add(data)
      }
    } finally {
      setSaving(false)
      onClose()
    }
  }

  async function handleDelete() {
    if (!diary?.id) return
    await db.diaries.delete(diary.id)
    setConfirmOpen(false)
    onClose()
  }

  const valid = date && content.trim().length > 0

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title={isEdit ? '编辑日记' : '写日记'}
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
            <Button onClick={handleSave} disabled={!valid || saving} className="flex-1">
              {saving ? '保存中…' : '保存'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* 日期 */}
          <div>
            <label htmlFor={dateId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              日期
            </label>
            <input
              id={dateId}
              name="diaryDate"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-11 px-3 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px]"
            />
          </div>

          {/* 心情 */}
          <div>
            <span className="block text-[13px] font-semibold text-[var(--text-muted)] mb-2">
              今天心情
            </span>
            <div className="flex gap-2" role="radiogroup" aria-label="心情">
              {MOODS.map((m) => (
                <button
                  key={m.v}
                  type="button"
                  role="radio"
                  aria-checked={mood === m.v}
                  aria-label={m.label}
                  title={m.label}
                  onClick={() => setMood(m.v)}
                  className={[
                    'w-10 h-10 rounded-btn flex items-center justify-center transition-all',
                    mood === m.v
                      ? 'ring-2 ring-offset-2 ring-[var(--accent)] bg-[var(--surface-2)]'
                      : 'bg-[var(--surface-2)] hover:opacity-80',
                  ].join(' ')}
                  style={{
                    // 颜色圆点
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-full"
                    style={{ backgroundColor: m.color }}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
            <p className="text-[11px] text-[var(--text-faint)] mt-1">
              {MOODS.find((m) => m.v === mood)?.label}
            </p>
          </div>

          {/* 内容 */}
          <div>
            <label htmlFor={contentId} className="block text-[13px] font-semibold text-[var(--text-muted)] mb-1.5">
              今天发生了什么
            </label>
            <textarea
              id={contentId}
              name="diaryContent"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={10}
              placeholder="记录下今天的经历、想法、情绪…"
              className="w-full px-3 py-2 rounded-input bg-[var(--surface-2)] border border-transparent focus:border-[var(--accent)] outline-none text-[15px] resize-none leading-relaxed"
            />
          </div>
        </div>
      </Sheet>

      <ConfirmDialog
        open={confirmOpen}
        title="删除这篇日记？"
        description="删除后无法恢复。"
        confirmLabel="删除"
        danger
        onConfirm={handleDelete}
        onCancel={() => setConfirmOpen(false)}
      />
    </>
  )
}
