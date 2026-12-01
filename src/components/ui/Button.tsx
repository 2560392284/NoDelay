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

const sizeStyles: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm rounded-btn',
  md: 'h-11 px-4 text-[15px] rounded-btn',
  lg: 'h-12 px-6 text-base rounded-btn',
}

export function Button({
  variant = 'primary',
  size = 'md',
  children,
  className = '',
  ...rest
}: ButtonProps) {
  return (
    <button
      className={[
        'inline-flex items-center justify-center font-medium transition-opacity duration-btn',
        'min-h-[44px] min-w-[44px]',
        variantStyles[variant],
        sizeStyles[size],
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </button>
  )
}
