import { useId, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useDialogA11y } from '@/hooks/useDialogA11y'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  /** 固定底部的操作区，不随内容滚动，始终可见 */
  footer?: ReactNode
}

/**
 * 底部抽屉
 * 结构：拖拽条 + 标题栏（固定）→ 内容区（滚动）→ 操作区（固定）
 * 内容再长也不会把保存按钮挤出屏幕
 */
export function Sheet({ open, onClose, title, children, footer }: SheetProps) {
  const containerRef = useDialogA11y(open, onClose)
  const titleId = useId()

  if (!open) return null

  // 挂到 body，避免被祖先的 transform / 动画 / 层叠上下文改变 fixed 的定位参照
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6">
      {/* 蒙层 */}
      <div
        className="absolute inset-0 bg-black/30 animate-[fadeIn_200ms_ease-out]"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        ref={containerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        className="relative w-full max-w-[520px] bg-surface rounded-t-card lg:rounded-card shadow-[var(--shadow-float)] animate-[slideUp_260ms_var(--ease-sheet)] lg:animate-[fadeInUp_180ms_ease-out] flex flex-col max-h-[90dvh] lg:max-h-[85dvh]"
      >
        {/* 拖拽条（仅移动端，纯装饰） */}
        <div className="lg:hidden flex-shrink-0 flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-[var(--text-faint)] opacity-40" aria-hidden="true" />
        </div>

        {/* 标题栏：固定不滚动 */}
        <div className="flex-shrink-0 px-5 pt-0 lg:pt-5 pb-2 flex items-start justify-between gap-3">
          {title ? (
            <h2 id={titleId} className="text-lg font-semibold text-[var(--text)]">{title}</h2>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="-mr-2 -mt-1 w-10 h-10 flex-shrink-0 rounded-btn flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* 内容区：唯一可滚动区域 */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pb-5">
          {children}
        </div>

        {/* 操作区：固定底部 */}
        {footer && (
          <div
            className="flex-shrink-0 border-t border-[var(--border)] px-5 pt-3"
            style={{ paddingBottom: 'calc(16px + env(safe-area-inset-bottom))' }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}
