'use client'

import { useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { cn } from '@/lib/cn'

interface OTPInputProps {
  length?: number
  onComplete: (otp: string) => void
  error?: boolean
  disabled?: boolean
  autoFocus?: boolean
}

export function OTPInput({
  length = 6,
  onComplete,
  error,
  disabled,
  autoFocus = true,
}: OTPInputProps) {
  const [values, setValues] = useState<string[]>(Array(length).fill(''))
  const inputs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (autoFocus) inputs.current[0]?.focus()
  }, [autoFocus])

  const handleChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1)
    if (!digit) return
    const next = [...values]
    next[index] = digit
    setValues(next)
    if (index < length - 1) inputs.current[index + 1]?.focus()
    if (next.every(v => v !== '')) onComplete(next.join(''))
  }

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      e.preventDefault()
      const next = [...values]
      if (next[index]) {
        next[index] = ''
        setValues(next)
      } else if (index > 0) {
        next[index - 1] = ''
        setValues(next)
        inputs.current[index - 1]?.focus()
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputs.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      inputs.current[index + 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) return
    const next = Array(length).fill('')
    pasted.split('').forEach((c, i) => { next[i] = c })
    setValues(next)
    const focusIdx = Math.min(pasted.length, length - 1)
    inputs.current[focusIdx]?.focus()
    if (pasted.length === length) onComplete(pasted)
  }

  return (
    <div className="flex gap-2.5 justify-center" onPaste={handlePaste}>
      {values.map((val, i) => {
        const filled = val !== ''
        return (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: i * 0.045, ease: 'easeOut' }}
          >
            <input
              ref={el => { inputs.current[i] = el }}
              type="text"
              inputMode="numeric"
              maxLength={2}
              value={val}
              disabled={disabled}
              onChange={e => handleChange(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
              onFocus={e => e.target.select()}
              className={cn(
                'w-11 h-14 text-center text-xl font-bold font-mono rounded-xl',
                'outline-none transition-all duration-150 select-none',
                'focus:ring-1',
                error
                  ? 'bg-danger/5 border border-danger/50 text-danger focus:ring-danger/20'
                  : filled
                    ? 'bg-accent/8 border border-accent/40 text-text-1 focus:ring-accent/20'
                    : 'bg-elevated border border-[rgba(255,255,255,0.06)] text-text-1 focus:border-accent/40 focus:bg-accent/5 focus:ring-accent/20',
                disabled && 'opacity-40 cursor-not-allowed',
              )}
            />
          </motion.div>
        )
      })}
    </div>
  )
}
