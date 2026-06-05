import { AnimatedOrbs } from '@/components/AnimatedOrbs'
import { Logo } from '@/components/Logo'
import Link from 'next/link'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen bg-bg flex flex-col items-center justify-center px-6">
      <AnimatedOrbs intensity="subtle" />

      <div className="relative z-10 w-full max-w-sm">
        <div className="text-center mb-10">
          <Link href="/">
            <Logo size="md" />
          </Link>
        </div>
        {children}
      </div>

      <p className="relative z-10 mt-10 text-xs text-text-3 font-mono">
        © 2026 SendAM · Built on Arc
      </p>
    </div>
  )
}
