'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { useWallets } from '@privy-io/react-auth'
import { TransactionList } from '@/components/features/TransactionList'

const FILTERS = ['All', 'Completed', 'Processing', 'Failed'] as const
type Filter = typeof FILTERS[number]

export default function HistoryPage() {
  const [filter, setFilter] = useState<Filter>('All')
  const { wallets } = useWallets()
  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')
  const walletAddress = embeddedWallet?.address ?? ''

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-3xl mx-auto">
      <div className="mb-6 sm:mb-8">
        <p className="font-mono text-[10px] tracking-[0.2em] text-text-3 uppercase mb-1">History</p>
        <h1 className="font-display font-bold text-2xl text-text-1">Transaction history</h1>
      </div>

      {/* Filter tabs — horizontally scrollable on mobile */}
      <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0 mb-6">
        <div className="flex gap-1 p-1 rounded-xl w-max"
             style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}>
          {FILTERS.map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="relative px-4 py-2 rounded-lg text-xs font-mono tracking-wide transition-colors duration-150 whitespace-nowrap"
              style={{ color: filter === f ? 'var(--color-text-1)' : 'var(--color-text-3)' }}
            >
              {filter === f && (
                <motion.div
                  layoutId="filter-pill"
                  className="absolute inset-0 rounded-lg"
                  style={{ background: 'var(--color-elevated)' }}
                  transition={{ type: 'spring', stiffness: 450, damping: 40 }}
                />
              )}
              <span className="relative z-10">{f}</span>
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      <div
        className="rounded-2xl p-4 sm:p-5"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <TransactionList
          showHeader={false}
          status={filter === 'All' ? undefined : filter.toLowerCase()}
          walletAddress={walletAddress}
          paginate
        />
      </div>
    </div>
  )
}
