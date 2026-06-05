'use client'

import { cn } from '@/lib/cn'
import { forwardRef } from 'react'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  fullWidth?: boolean
}

const variants = {
  primary: [
    'bg-accent text-bg font-semibold',
    'hover:scale-95 active:scale-90',
    'hover:shadow-[0_0_24px_rgba(0,229,153,0.35)]',
    'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 disabled:hover:shadow-none',
  ].join(' '),

  secondary: [
    'bg-elevated text-text-1 font-medium',
    'border border-default',
    'hover:scale-95 active:scale-90 hover:border-[rgba(255,255,255,0.18)]',
    'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100',
  ].join(' '),

  ghost: [
    'text-text-2 font-medium',
    'hover:text-text-1 hover:scale-95 active:scale-90',
    'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100',
  ].join(' '),

  danger: [
    'bg-danger text-white font-semibold',
    'hover:scale-95 active:scale-90',
    'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100',
  ].join(' '),
}

const sizes = {
  sm: 'text-sm px-4 py-2 rounded-lg',
  md: 'text-sm px-5 py-3 rounded-xl',
  lg: 'text-base px-6 py-3.5 rounded-xl',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', fullWidth, className, children, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center gap-2 transition-all duration-150 select-none',
          variants[variant],
          sizes[size],
          fullWidth && 'w-full',
          className,
        )}
        {...props}
      >
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
