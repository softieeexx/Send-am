'use client'

import { usePrivy } from '@privy-io/react-auth'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { AnimatedOrbs } from '@/components/AnimatedOrbs'
import { Sidebar, MobileNav } from '@/components/layout/Sidebar'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, authenticated } = usePrivy()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (ready && !authenticated) {
      router.replace('/sign-in')
    }
  }, [ready, authenticated, router])

  // Show spinner only while Privy is initialising — not during redirect
  if (!ready) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div
            className="w-10 h-10 rounded-full border-2 animate-spin"
            style={{ borderColor: 'rgba(0,229,153,0.2)', borderTopColor: '#00E599' }}
          />
          <p className="font-mono text-xs text-text-3 tracking-widest uppercase">Loading</p>
        </div>
      </div>
    )
  }

  // Not authenticated — silent, redirect is already firing via useEffect
  if (!authenticated) return null

  return (
    <div className="flex min-h-screen bg-bg">
      <AnimatedOrbs intensity="subtle" />
      <Sidebar />

      <main className="relative z-10 flex-1 min-h-screen overflow-y-auto pb-20 md:pb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>

      <MobileNav />
    </div>
  )
}
