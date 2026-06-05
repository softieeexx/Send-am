import { WalletCard } from '@/components/features/WalletCard'
import { TransactionList } from '@/components/features/TransactionList'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export default function DashboardPage() {
  return (
    <div className="px-6 py-8 max-w-3xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <p className="font-mono text-[10px] tracking-[0.2em] text-text-3 uppercase mb-1">Dashboard</p>
        <h1 className="font-display font-bold text-2xl text-text-1">
          Good morning, <span style={{ color: '#00E599' }}>Adewale</span>
        </h1>
      </div>

      {/* Wallet card */}
      <div className="mb-8">
        <WalletCard />
      </div>

      {/* Rate snapshot */}
      <div
        className="grid grid-cols-3 gap-3 mb-8 p-4 rounded-xl"
        style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.05)' }}
      >
        {[
          { label: 'USDC / NGN', value: '₦1,670', mono: true },
          { label: 'Platform fee', value: '1.5%', mono: true },
          { label: 'Avg. payout', value: '< 10 min', mono: false },
        ].map(({ label, value, mono }) => (
          <div key={label}>
            <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-1">{label}</p>
            <p className={`text-text-1 font-semibold ${mono ? 'tabular font-mono' : ''}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Recent transactions */}
      <div
        className="rounded-2xl p-5"
        style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.05)' }}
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
        <TransactionList limit={3} showHeader={false} />
      </div>
    </div>
  )
}
