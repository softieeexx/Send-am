'use client'

import Link from 'next/link'
import { cn } from '@/lib/cn'

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl'
  href?: string
  className?: string
}

const sizes = {
  sm:  'text-lg font-extrabold',
  md:  'text-2xl font-extrabold',
  lg:  'text-4xl font-black',
  xl:  'text-7xl font-black',
}

export function Logo({ size = 'md', href = '/', className }: LogoProps) {
  const content = (
    <span className={cn('font-display tracking-tight leading-none', sizes[size], className)}>
      Send<span style={{ color: '#00E599' }}>AM</span>
    </span>
  )

  if (href) {
    return <Link href={href} className="inline-block">{content}</Link>
  }

  return content
}
