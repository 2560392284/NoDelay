import { useEffect, type ReactNode } from 'react'

interface SheetProps {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
}

export function Sheet({ open, onClose, title, children }: SheetProps) {
  // ESC 关闭
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-end" role="dialog" aria-modal="true">
      {/* 蒙层 */}
      <div
        className="absolute inset-0 bg-black/30 animate-[fadeIn_200ms_ease-out]"
        onClick={onClose}
      />
      {/* 抽屉内容 */}
      <div
        className="relative w-full max-w-[520px] mx-auto bg-surface rounded-t-card pb-safe animate-[slideUp_260ms_var(--ease-sheet)] shadow-[var(--shadow-float)]"
        role="dialog"
      >
        {/* 拖拽条 */}
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full bg-[var(--text-faint)] opacity-40" />
        </div>
        {title && (
          <div className="px-5 pb-3">
            <h2 className="text-lg font-semibold text-[var(--text)]">{title}</h2>
          </div>
        )}
        <div className="px-5 pb-6">
          {children}
        </div>
      </div>
    </div>
  )
}
