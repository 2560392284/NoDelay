import { useEffect, useRef } from 'react'

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

/**
 * 弹窗栈：只有最上层的弹窗响应 Esc 与 Tab，
 * 避免 Sheet 上再叠确认框时一次 Esc 关掉两层。
 */
const dialogStack: symbol[] = []

/**
 * 弹窗无障碍能力：
 * 1. 锁定 body 滚动
 * 2. Tab 焦点陷阱（循环在弹窗内）
 * 3. Esc 关闭
 * 4. 关闭后把焦点还给触发元素
 */
export function useDialogA11y(open: boolean, onClose: () => void) {
  const containerRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!open) return

    const token = Symbol('dialog')
    dialogStack.push(token)
    previousFocus.current = document.activeElement as HTMLElement | null

    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const container = containerRef.current
    // 若内部已有元素获得焦点（如输入框 autoFocus），不要抢走
    if (container && !container.contains(document.activeElement)) {
      container.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    }

    function handleKeyDown(e: KeyboardEvent) {
      // 只处理最上层弹窗
      if (dialogStack[dialogStack.length - 1] !== token) return

      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !container) return

      const items = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (items.length === 0) {
        e.preventDefault()
        return
      }
      const first = items[0]
      const last = items[items.length - 1]

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      const index = dialogStack.indexOf(token)
      if (index !== -1) dialogStack.splice(index, 1)

      // 栈内仍有弹窗时不恢复页面滚动
      if (dialogStack.length === 0) {
        document.body.style.overflow = prevOverflow
      }
      previousFocus.current?.focus?.()
    }
  }, [open, onClose])

  return containerRef
}
