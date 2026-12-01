import { useId, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './Button'
import { useDialogA11y } from '@/hooks/useDialogA11y'

interface ConfirmDialogProps {
  open: boolean
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** 危险操作用红色确认按钮 */
  danger?: boolean
  busy?: boolean
  busyLabel?: string
  onConfirm: () => void
  onCancel: () => void
}

/**
 * 通用二次确认弹窗
 * 替代原生 confirm()，样式与主题一致，带焦点陷阱
 */
export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = '确认',
  cancelLabel = '取消',
  danger = false,
  busy = false,
  busyLabel = '正在处理…',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const containerRef = useDialogA11y(open, onCancel)
  const titleId = useId()
  const descId = useId()

  if (!open) return null

  // 挂到 body，避免被祖先的 transform / 动画 / 层叠上下文改变 fixed 的定位参照
  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center px-5">
      <div
        className="absolute inset-0 bg-black/30 animate-[fadeIn_200ms_ease-out]"
        aria-hidden="true"
        onClick={busy ? undefined : onCancel}
      />
      <div
        ref={containerRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="relative w-full max-w-sm rounded-card bg-surface p-5 shadow-[var(--shadow-float)] overscroll-contain animate-[fadeInUp_180ms_ease-out]"
      >
        <h2 id={titleId} className="text-lg font-semibold text-[var(--text)]">{title}</h2>
        {description && (
          <p id={descId} className="text-sm text-[var(--text-muted)] mt-2 mb-5">{description}</p>
        )}
        <div className="grid grid-cols-2 gap-3 mt-5">
          <Button variant="secondary" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
