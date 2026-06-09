'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { ExternalLink, ArrowDownUp, Send, ArrowDownLeft } from 'lucide-react'
import { usePrivy } from '@privy-io/react-auth'
import { cacheGet, cacheSet } from '@/lib/cache'
import { StatusBadge } from '@/components/ui/Badge'
import { formatUSDC, formatNGN, formatDate } from '@/lib/utils'

interface Tx {
  id: string
  usdc_amount: number
  ngn_amount: number
  status: 'pending' | 'processing' | 'completed' | 'failed'
  bank_name: string
  account_tail: string
  tx_hash: string
  payout_ref: string
  created_at: string
  tx_type: 'sell' | 'send' | 'deposit'
  to_address: string
}

interface TransactionListProps {
  limit?: number
  showHeader?: boolean
  status?: string
  refreshKey?: number
  walletAddress?: string
}

export function TransactionList({ limit = 20, showHeader = true, status, refreshKey = 0, walletAddress }: TransactionListProps) {
  const { user } = usePrivy()
  const [txs, setTxs] = useState<Tx[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user?.id) { setLoading(false); return }

    const cacheKey = `txns:${user.id}:${status ?? 'all'}:${limit}`

    // Show stale cache immediately (only on first load, not on explicit refreshes)
    if (refreshKey === 0) {
      const cached = cacheGet<Tx[]>(cacheKey)
      if (cached) { setTxs(cached); setLoading(false) }
      else setLoading(true)
    } else {
      setLoading(false) // keep showing existing rows while re-fetching
    }

    // Sync deposits first (fire-and-forget), then fetch tx list
    const run = async () => {
      if (walletAddress) {
        try {
          const res = await fetch('/api/deposits', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.id, walletAddress }),
          })
          await res.json() // wait for sync to complete before fetching list
        } catch {}
      }

      const params = new URLSearchParams({ userId: user.id, limit: String(limit) })
      if (status) params.set('status', status)
      try {
        const res = await fetch(`/api/transactions?${params}`)
        const data = res.ok ? await res.json() : []
        const fresh = Array.isArray(data) ? data : []
        setTxs(fresh)
        cacheSet(cacheKey, fresh, 60_000)
      } catch {}
      setLoading(false)
    }

    run()
  }, [user?.id, limit, status, refreshKey, walletAddress])

  return (
    <div>
      {showHeader && (
        <div className="flex items-center justify-between mb-4">
          <p className="font-mono text-[10px] tracking-[0.18em] text-text-3 uppercase">Recent transactions</p>
        </div>
      )}

      {loading ? (
        <div className="space-y-1">
          {Array.from({ length: Math.min(limit, 3) }).map((_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5 rounded-xl animate-pulse">
              <div className="w-9 h-9 rounded-xl flex-shrink-0" style={{ background: 'var(--border-subtle)' }} />
              <div className="flex-1 space-y-2">
                <div className="h-3 rounded w-32" style={{ background: 'var(--border-subtle)' }} />
                <div className="h-2.5 rounded w-20" style={{ background: 'var(--border-subtle)' }} />
              </div>
              <div className="w-16 h-4 rounded" style={{ background: 'var(--border-subtle)' }} />
            </div>
          ))}
        </div>
      ) : txs.length === 0 ? (
        <div className="text-center py-12">
          <ArrowDownUp size={28} className="text-text-3 mx-auto mb-3" />
          <p className="text-text-3 text-sm">No transactions yet</p>
          <p className="text-text-3 text-xs mt-1">Your sell, send, and deposit history will appear here</p>
        </div>
      ) : (
        <div className="space-y-1">
          {txs.map((tx, i) => {
            const isSend    = tx.tx_type === 'send'
            const isDeposit = tx.tx_type === 'deposit'
            const TxIcon    = isDeposit ? ArrowDownLeft : isSend ? Send : ArrowDownUp
            const iconBg    = isDeposit ? 'var(--accent-dim)' : isSend ? 'var(--accent-2-dim,var(--accent-dim))' : 'var(--border-subtle)'
            const iconColor = isDeposit ? 'var(--color-accent)' : isSend ? 'var(--color-accent-2)' : undefined
            const label     = isDeposit
              ? `From ${tx.to_address ? tx.to_address.slice(0, 6) + '…' + tx.to_address.slice(-4) : 'external'}`
              : isSend
              ? `To ${tx.to_address ? tx.to_address.slice(0, 6) + '…' + tx.to_address.slice(-4) : 'external'}`
              : tx.bank_name
            return (
              <motion.div
                key={tx.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.35, delay: i * 0.06, ease: 'easeOut' }}
                className="flex items-center gap-3 sm:gap-4 px-3 sm:px-4 py-3 sm:py-3.5 rounded-xl hover:bg-surface transition-colors duration-150 group cursor-default"
              >
                <div
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: iconBg }}
                >
                  <TxIcon size={13} style={{ color: iconColor }} className={iconColor ? '' : 'text-text-3'} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-text-1 text-sm font-medium truncate">{label}</span>
                    <span className="text-text-3 text-xs flex-shrink-0">·</span>
                    <span className="text-text-2 text-sm tabular flex-shrink-0">{formatUSDC(Number(tx.usdc_amount))} USDC</span>
                  </div>
                  <p className="text-text-3 text-xs mt-0.5">{formatDate(tx.created_at)}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                  {isDeposit ? (
                    <span className="text-sm font-semibold tabular" style={{ color: 'var(--color-accent)' }}>
                      +{formatUSDC(Number(tx.usdc_amount))} USDC
                    </span>
                  ) : isSend ? (
                    <span className="text-text-3 text-xs font-mono">On-chain send</span>
                  ) : tx.status === 'completed' ? (
                    <span className="text-text-1 text-sm font-semibold tabular">₦{formatNGN(Number(tx.ngn_amount))}</span>
                  ) : tx.status === 'failed' ? (
                    <span className="text-danger text-sm font-medium">Failed</span>
                  ) : null}
                  {!isDeposit && <StatusBadge status={tx.status} />}
                  {isDeposit && <span className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Deposit</span>}
                </div>
                {tx.tx_hash && (
                  <a
                    href={`https://testnet.arcscan.app/tx/${tx.tx_hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-text-3 hover:text-accent transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0"
                  >
                    <ExternalLink size={13} />
                  </a>
                )}
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
