import { cn } from '@/lib/cn'

interface LogoMarkProps {
  size?: number
  className?: string
}

export function LogoMark({ size = 24, className }: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
    >
      <rect width="32" height="32" rx="7" style={{ fill: 'var(--color-accent)' }} />
      {/* Diagonal shaft: bottom-left → top-right corner */}
      <line
        x1="9" y1="22"
        x2="22" y2="10"
        stroke="white"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Corner-bracket arrowhead at tip */}
      <polyline
        points="14,10 22,10 22,17"
        fill="none"
        stroke="white"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
