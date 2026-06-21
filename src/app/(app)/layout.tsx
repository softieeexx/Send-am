'use client'

import { usePrivy, useWallets } from '@privy-io/react-auth'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { AnimatedOrbs } from '@/components/AnimatedOrbs'
import { Sidebar, MobileNav } from '@/components/layout/Sidebar'
import { LogoMark } from '@/components/LogoMark'
import { PasskeyVerifyModal } from '@/components/features/PasskeyVerifyModal'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const privy = usePrivy()
  const { ready, authenticated, user } = privy
  const { wallets } = useWallets()
  const router = useRouter()
  const pathname = usePathname()

  const [passkeyGated, setPasskeyGated] = useState(false)
  const [passkeyChecked, setPasskeyChecked] = useState(false)

  useEffect(() => {
    if (ready && !authenticated) {
      router.replace('/sign-in')
    }
  }, [ready, authenticated, router])

  // Auto-create embedded wallet for users who authenticated before wallet creation was configured
  useEffect(() => {
    if (!ready || !authenticated) return
    const hasEmbedded = wallets.some(w => w.walletClientType === 'privy')
    if (!hasEmbedded) {
      ;(privy as any).createWallet?.().catch(() => {})
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, authenticated, wallets.length])

  // Check if passkey 2FA is required after login
  useEffect(() => {
    if (!ready || !authenticated || !user?.id || passkeyChecked) return
    const verifiedKey = `passkey:login:verified:${user.id}`
    if (sessionStorage.getItem(verifiedKey)) { setPasskeyChecked(true); return }

    Promise.all([
      fetch(`/api/passkeys/settings?userId=${encodeURIComponent(user.id)}`).then(r => r.json()),
      fetch(`/api/passkeys/check?userId=${encodeURIComponent(user.id)}`).then(r => r.json()),
    ]).then(([settings, check]) => {
      if (settings.require_passkey_login && check.hasPasskey) {
        setPasskeyGated(true)
      } else {
        setPasskeyChecked(true)
      }
    }).catch(() => setPasskeyChecked(true))
  }, [ready, authenticated, user?.id, passkeyChecked])

  if (!ready) {
    return (
      <div className="min-h-screen bg-bg flex items-center justify-center">
        <motion.div
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <LogoMark size={40} />
        </motion.div>
      </div>
    )
  }

  if (!authenticated) return null

  return (
    <div className="flex h-screen overflow-hidden">
      <div
        className="fixed inset-0 z-0 pointer-events-none app-bg-img"
        style={{
          backgroundImage: 'url(/landing-bg.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <AnimatedOrbs intensity="subtle" />
      <Sidebar />

      <main className="relative z-10 flex-1 overflow-y-auto pb-20 md:pb-0">
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {children}
        </motion.div>
      </main>

      <MobileNav />

      <AnimatePresence>
        {passkeyGated && user?.id && (
          <PasskeyVerifyModal
            userId={user.id}
            title="Verify to continue"
            description="Your account requires passkey verification each session."
            onVerified={() => {
              sessionStorage.setItem(`passkey:login:verified:${user.id}`, '1')
              setPasskeyGated(false)
              setPasskeyChecked(true)
            }}
            onCancel={async () => {
              await privy.logout()
              router.replace('/sign-in')
            }}
            autoStart
          />
        )}
      </AnimatePresence>
    </div>
  )
}
