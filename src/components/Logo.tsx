'use client'

import Link from 'next/link'
import { cn } from '@/lib/cn'
import { LogoMark } from '@/components/LogoMark'

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  href?: string
  className?: string
  markOnly?: boolean
}

const textSizes = {
  sm:  'text-sm font-extrabold',
  md:  'text-xl font-extrabold',
  lg:  'text-3xl font-black',
  xl:  'text-6xl font-black',
}

const markSizes = {
  sm: 20,
  md: 26,
  lg: 34,
  xl: 56,
}

const gaps = {
  sm:  'gap-1.5',
  md:  'gap-2',
  lg:  'gap-2.5',
  xl:  'gap-4',
}

export function Logo({ size = 'md', href = '/', className, markOnly = false }: LogoProps) {
  const content = (
    <span className={cn('inline-flex items-center', gaps[size], className)}>
      <LogoMark size={markSizes[size]} />
      {!markOnly && (
        <span className={cn('font-display tracking-tight leading-none', textSizes[size])}>
          Send<span style={{ color: 'var(--color-accent)' }}>AM</span>
        </span>
      )}
    </span>
  )

  if (href) {
    return <Link href={href} className="inline-block">{content}</Link>
  }

  return content
}
