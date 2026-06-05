'use client'

import { cn } from '@/lib/cn'
import { forwardRef } from 'react'

interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'prefix'> {
  label?: string
  hint?: string
  error?: string
  suffix?: React.ReactNode
  prefix?: React.ReactNode
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, hint, error, suffix, prefix, className, ...props }, ref) => {
    return (
      <div className="w-full">
        {label && (
          <label className="block text-xs font-mono tracking-[0.12em] text-text-3 uppercase mb-2">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {prefix && (
            <div className="absolute left-3.5 text-text-3 flex items-center">{prefix}</div>
          )}
          <input
            ref={ref}
            className={cn(
              'w-full bg-elevated text-text-1 rounded-xl px-3.5 py-3',
              'border border-[var(--border-subtle)]',
              'focus:outline-none focus:border-accent/40 focus:ring-1 focus:ring-accent/20',
              'placeholder:text-text-3',
              'transition-colors duration-150',
              'disabled:opacity-50 disabled:cursor-not-allowed',
              prefix && 'pl-9',
              suffix && 'pr-9',
              error && 'border-danger/60 focus:border-danger/60 focus:ring-danger/20',
              className,
            )}
            {...props}
          />
          {suffix && (
            <div className="absolute right-3.5 text-text-3 flex items-center">{suffix}</div>
          )}
        </div>
        {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
        {hint && !error && <p className="mt-1.5 text-xs text-text-3">{hint}</p>}
      </div>
    )
  }
)

Input.displayName = 'Input'
