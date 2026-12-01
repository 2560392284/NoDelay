import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  children: ReactNode
}

const variantStyles: Record<Variant, string> = {
  primary:
    'bg-accent text-[var(--surface)] hover:opacity-90 active:opacity-80',
  secondary:
    'bg-[var(--surface-2)] text-[var(--text)] hover:opacity-90',
  ghost:
    'bg-transparent text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]',
  danger:
    'bg-[var(--danger)] text-[var(--surface)] hover:opacity-90',
}

// 触控高度随尺寸变化，小号按钮不再被强制拉到 44px
const sizeStyles: Record<Size, string> = {
  sm: 'h-9 min-h-[36px] px-3 text-sm rounded-btn',
  md: 'h-11 min-h-[44px] px-4 text-[15px] rounded-btn',
  lg: 'h-12 min-h-[48px] px-6 text-base rounded-btn',
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={[
        'inline-flex items-center justify-center font-medium transition-opacity duration-btn',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]',
        variantStyles[variant],
        sizeStyles[size],
        disabled ? 'opacity-45 cursor-not-allowed' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}
