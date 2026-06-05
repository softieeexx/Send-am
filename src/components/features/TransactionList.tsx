'use client'

import { motion } from 'framer-motion'
import { ExternalLink, ArrowDownUp } from 'lucide-react'
import { StatusBadge } from '@/components/ui/Badge'
import { formatUSDC, formatNGN, formatDate, MOCK_TRANSACTIONS } from '@/lib/utils'

interface TransactionListProps {
  limit?: number
  showHeader?: boolean
}

export function TransactionList({ limit, showHeader = true }: TransactionListProps) {
  const txs = limit ? MOCK_TRANSACTIONS.slice(0, limit) : MOCK_TRANSACTIONS

  return (
    <div>
      {showHeader && (
        <div className="flex items-center justify-between mb-4">
          <p className="font-mono text-[10px] tracking-[0.18em] text-text-3 uppercase">Recent transactions</p>
        </div>
      )}

      {txs.length === 0 ? (
        <div className="text-center py-12">
          <ArrowDownUp size={28} className="text-text-3 mx-auto mb-3" />
          <p className="text-text-3 text-sm">No transactions yet</p>
          <p className="text-text-3 text-xs mt-1">Your sell history will appear here</p>
        </div>
      ) : (
        <div className="space-y-1">
          {txs.map((tx, i) => (
            <motion.div
              key={tx.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35, delay: i * 0.06, ease: 'easeOut' }}
              className="flex items-center gap-4 px-4 py-3.5 rounded-xl hover:bg-surface transition-colors duration-150 group cursor-default"
            >
              {/* Icon */}
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: 'rgba(255,255,255,0.04)' }}
              >
                <ArrowDownUp size={14} className="text-text-3" />
              </div>

              {/* Details */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-text-1 text-sm font-medium">{tx.bank}</span>
                  <span className="text-text-3 text-xs">·</span>
                  <span className="text-text-2 text-sm tabular">{formatUSDC(tx.usdcAmount)} USDC</span>
                </div>
                <p className="text-text-3 text-xs mt-0.5">{formatDate(tx.createdAt)}</p>
              </div>

              {/* Amount + status */}
              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                {tx.status === 'completed' && (
                  <span className="text-text-1 text-sm font-semibold tabular">
                    ₦{formatNGN(tx.ngnAmount)}
                  </span>
                )}
                {tx.status === 'failed' && (
                  <span className="text-danger text-sm font-medium">Failed</span>
                )}
                <StatusBadge status={tx.status} />
              </div>

              {/* External link (hover) */}
              {tx.txHash && (
                <a
                  href={`#${tx.txHash}`}
                  className="text-text-3 hover:text-accent transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0"
                >
                  <ExternalLink size={13} />
                </a>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
