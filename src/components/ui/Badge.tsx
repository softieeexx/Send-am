import { cn } from '@/lib/cn'

type Status = 'completed' | 'processing' | 'pending' | 'failed'

const statusMap: Record<Status, { label: string; dot: string; bg: string; text: string }> = {
  completed:  { label: 'Completed',  dot: 'bg-success', bg: 'bg-success/10',  text: 'text-success' },
  processing: { label: 'Processing', dot: 'bg-pending', bg: 'bg-pending/10',  text: 'text-pending' },
  pending:    { label: 'Pending',    dot: 'bg-warning', bg: 'bg-warning/10',  text: 'text-warning' },
  failed:     { label: 'Failed',     dot: 'bg-danger',  bg: 'bg-danger/10',   text: 'text-danger' },
}

interface BadgeProps {
  status: Status
  className?: string
}

export function StatusBadge({ status, className }: BadgeProps) {
  const s = statusMap[status]
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2 py-1 rounded-md font-mono text-xs', s.bg, s.text, className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full flex-shrink-0', s.dot)} />
      {s.label}
    </span>
  )
}
