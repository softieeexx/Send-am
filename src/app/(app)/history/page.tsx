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
    <div className="px-6 py-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <p className="font-mono text-[10px] tracking-[0.2em] text-text-3 uppercase mb-1">History</p>
        <h1 className="font-display font-bold text-2xl text-text-1">Transaction history</h1>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 p-1 rounded-xl mb-6 w-fit"
           style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.05)' }}>
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="relative px-4 py-2 rounded-lg text-xs font-mono tracking-wide transition-colors duration-150"
            style={{ color: filter === f ? '#EEEEEF' : '#6C6C74' }}
          >
            {filter === f && (
              <motion.div
                layoutId="filter-pill"
                className="absolute inset-0 rounded-lg"
                style={{ background: '#141428' }}
                transition={{ type: 'spring', stiffness: 450, damping: 40 }}
              />
            )}
            <span className="relative z-10">{f}</span>
          </button>
        ))}
      </div>

      {/* List */}
      <div
        className="rounded-2xl p-5"
        style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.05)' }}
      >
        <TransactionList
          showHeader={false}
          status={filter === 'All' ? undefined : filter.toLowerCase()}
          walletAddress={walletAddress}
        />
      </div>
    </div>
  )
}
