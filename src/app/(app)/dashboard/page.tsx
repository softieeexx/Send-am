'use client'

import { usePrivy, useWallets } from '@privy-io/react-auth'
import { useState, useEffect } from 'react'
import { AnimatePresence } from 'framer-motion'
import { WalletCard } from '@/components/features/WalletCard'
import { TransactionList } from '@/components/features/TransactionList'
import { PasskeySetupModal } from '@/components/features/PasskeySetupModal'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { cacheGet, cacheSet } from '@/lib/cache'
import { useRate } from '@/lib/useRate'

export default function DashboardPage() {
  const { user } = usePrivy()
  const { wallets } = useWallets()
  const [firstName, setFirstName] = useState('')
  const [historyKey, setHistoryKey] = useState(0)
  const { liveRate } = useRate()
  const [showPasskeyPrompt, setShowPasskeyPrompt] = useState(false)

  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')
  const walletAddress = embeddedWallet?.address ?? ''

  // Register wallet address so email→address lookup works
  useEffect(() => {
    if (!user?.id || !walletAddress) return
    fetch('/api/wallet', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, walletAddress }),
    }).catch(() => {})
  }, [user?.id, walletAddress])

  useEffect(() => {
    if (!user?.id) return
    const profileKey = `profile:${user.id}`
    const cached = cacheGet<{ full_name?: string }>(profileKey)
    if (cached) {
      const name = cached.full_name ?? user?.email?.address?.split('@')[0] ?? ''
      setFirstName(name.split(' ')[0])
    }
    fetch(`/api/profile?userId=${encodeURIComponent(user.id)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        const name = data?.full_name ?? user?.email?.address?.split('@')[0] ?? ''
        setFirstName(name.split(' ')[0])
        if (data) cacheSet(profileKey, data, 5 * 60_000)
      })
      .catch(() => {})
  }, [user?.id])

  // Check whether to suggest passkey setup for existing users
  useEffect(() => {
    if (!user?.id) return
    const seenKey = `passkey:seen:${user.id}`
    if (sessionStorage.getItem(seenKey)) return
    sessionStorage.setItem(seenKey, '1')

    Promise.all([
      fetch(`/api/passkeys/check?userId=${encodeURIComponent(user.id)}`).then(r => r.json()),
      fetch(`/api/passkeys/settings?userId=${encodeURIComponent(user.id)}`).then(r => r.json()),
    ]).then(([check, settings]) => {
      if (!check.hasPasskey && !settings.passkey_dismissed) {
        setShowPasskeyPrompt(true)
      }
    }).catch(() => {})
  }, [user?.id])

  const greeting = (() => {
    const h = new Date().getHours()
    if (h < 12) return 'Good morning'
    if (h < 17) return 'Good afternoon'
    return 'Good evening'
  })()

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <p className="font-mono text-[10px] tracking-[0.2em] text-text-3 uppercase mb-1">Dashboard</p>
        <h1 className="font-display font-bold text-2xl text-text-1">
          {greeting}{firstName ? <>, <span style={{ color: 'var(--color-accent)' }}>{firstName}</span></> : ''}
        </h1>
      </div>

      <div className="mb-8">
        <WalletCard onActivityUpdate={() => setHistoryKey(k => k + 1)} />
      </div>

      <div
        className="grid grid-cols-3 gap-3 mb-8 p-4 rounded-xl"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
      >
        {[
          { label: 'USDC / NGN', value: liveRate != null ? `₦${Math.round(liveRate).toLocaleString('en-NG')}` : '—', mono: true },
          { label: 'Platform fee', value: '1.5%', mono: true },
          { label: 'Avg. payout', value: '< 1 Min', mono: false },
        ].map(({ label, value, mono }) => (
          <div key={label}>
            <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-1">{label}</p>
            <p className={`text-text-1 font-semibold ${mono ? 'tabular font-mono' : ''}`}>{value}</p>
          </div>
        ))}
      </div>

      <div
        className="rounded-2xl p-5"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <div className="flex items-center justify-between mb-1">
          <p className="font-mono text-[10px] tracking-[0.18em] text-text-3 uppercase">Recent</p>
          <Link
            href="/history"
            className="flex items-center gap-1 text-xs text-text-3 hover:text-accent transition-colors font-mono"
          >
            All history <ArrowRight size={11} />
          </Link>
        </div>
        <TransactionList limit={3} showHeader={false} refreshKey={historyKey} walletAddress={walletAddress} />
      </div>

      <AnimatePresence>
        {showPasskeyPrompt && user?.id && (
          <PasskeySetupModal
            userId={user.id}
            isPopup
            onClose={() => setShowPasskeyPrompt(false)}
            onDismiss={() => setShowPasskeyPrompt(false)}
            onRegistered={() => setShowPasskeyPrompt(false)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
