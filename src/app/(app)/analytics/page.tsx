'use client'

import { useState, useEffect, useCallback } from 'react'
import { usePrivy, useWallets } from '@privy-io/react-auth'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Users, ArrowDownUp, DollarSign, TrendingUp, Copy, Check,
  ExternalLink, ShieldCheck, AlertTriangle, Loader2
} from 'lucide-react'
import { formatUSDC, formatDate, truncateAddress } from '@/lib/utils'

interface AdminStats {
  users: number
  txStats: {
    total_txs: number
    total_usdc: number
    total_ngn: number
    fees_usdc: number
    pending: number
    processing: number
    completed: number
    failed: number
    sells: number
    sends: number
    deposits: number
  }
  recentTxs: {
    id: string
    user_id: string
    usdc_amount: number
    ngn_amount: number
    status: string
    tx_type: string
    bank_name: string
    tx_hash: string
    created_at: string
    email: string
  }[]
  protocolAddress: string
  protocolBalance: number
}

interface AdminLog {
  id: string
  action: string
  target_id: string
  details: string
  created_at: string
  admin_email: string
  admin_name: string | null
}

function StatCard({ label, value, sub, icon: Icon, accent }: {
  label: string
  value: string
  sub?: string
  icon: React.ComponentType<{ size: number; className?: string }>
  accent?: boolean
}) {
  return (
    <div
      className="rounded-xl p-4"
      style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
    >
      <div className="flex items-start justify-between mb-3">
        <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase">{label}</p>
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center"
          style={{ background: accent ? 'var(--accent-dim)' : 'var(--color-elevated)' }}
        >
          <Icon size={13} className={accent ? 'text-accent' : 'text-text-3'} />
        </div>
      </div>
      <p className="text-text-1 font-bold text-xl tabular leading-none mb-1">{value}</p>
      {sub && <p className="text-text-3 text-xs">{sub}</p>}
    </div>
  )
}

const ACTION_LABELS: Record<string, string> = {
  grant_admin: 'Granted admin',
  withdraw_fees: 'Withdrew fees',
}

export default function AnalyticsPage() {
  const { user } = usePrivy()
  const { wallets } = useWallets()
  const router = useRouter()

  const [checking, setChecking] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [logs, setLogs] = useState<AdminLog[]>([])
  const [loading, setLoading] = useState(true)

  // Grant admin state
  const [grantEmail, setGrantEmail] = useState('')
  const [grantLoading, setGrantLoading] = useState(false)
  const [grantMsg, setGrantMsg] = useState<{ ok: boolean; text: string } | null>(null)

  // Withdrawal state
  const [withdrawAmount, setWithdrawAmount] = useState('')
  const [withdrawTo, setWithdrawTo] = useState('')
  const [withdrawLoading, setWithdrawLoading] = useState(false)
  const [withdrawMsg, setWithdrawMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const [copiedAddr, setCopiedAddr] = useState(false)

  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')
  const myWalletAddress = embeddedWallet?.address ?? ''
  const userEmail = user?.email?.address ?? ''

  const loadData = useCallback(async (userId: string) => {
    setLoading(true)
    try {
      const [statsRes, logsRes] = await Promise.all([
        fetch(`/api/admin/stats?userId=${encodeURIComponent(userId)}`),
        fetch(`/api/admin/logs?userId=${encodeURIComponent(userId)}`),
      ])
      if (statsRes.ok) setStats(await statsRes.json())
      if (logsRes.ok) setLogs(await logsRes.json())
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!user?.id) return
    const params = new URLSearchParams({ userId: user.id })
    if (userEmail) params.set('email', userEmail)

    fetch(`/api/admin/check?${params}`)
      .then(r => r.json())
      .then(d => {
        if (!d.isAdmin) { router.replace('/dashboard'); return }
        setIsAdmin(true)
        loadData(user.id)
      })
      .catch(() => router.replace('/dashboard'))
      .finally(() => setChecking(false))
  }, [user?.id, userEmail, router, loadData])

  // Pre-fill withdrawal destination with own wallet
  useEffect(() => {
    if (myWalletAddress && !withdrawTo) setWithdrawTo(myWalletAddress)
  }, [myWalletAddress, withdrawTo])

  const handleGrant = async () => {
    if (!grantEmail || !user?.id) return
    setGrantLoading(true)
    setGrantMsg(null)
    try {
      const res = await fetch('/api/admin/grant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId: user.id, targetEmail: grantEmail }),
      })
      const data = await res.json()
      if (res.ok) {
        setGrantMsg({ ok: true, text: `Admin access granted to ${grantEmail}` })
        setGrantEmail('')
        loadData(user.id)
      } else {
        setGrantMsg({ ok: false, text: data.error ?? 'Failed' })
      }
    } catch {
      setGrantMsg({ ok: false, text: 'Network error' })
    }
    setGrantLoading(false)
  }

  const handleWithdraw = async () => {
    if (!withdrawAmount || !withdrawTo || !user?.id) return
    setWithdrawLoading(true)
    setWithdrawMsg(null)
    try {
      const res = await fetch('/api/admin/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminId: user.id, toAddress: withdrawTo, amount: parseFloat(withdrawAmount) }),
      })
      const data = await res.json()
      if (res.ok) {
        setWithdrawMsg({ ok: true, text: `Sent. Tx: ${data.txHash?.slice(0, 10)}…` })
        setWithdrawAmount('')
        loadData(user.id)
      } else {
        setWithdrawMsg({ ok: false, text: data.error ?? 'Failed' })
      }
    } catch {
      setWithdrawMsg({ ok: false, text: 'Network error' })
    }
    setWithdrawLoading(false)
  }

  const copyAddr = () => {
    if (!stats?.protocolAddress) return
    navigator.clipboard.writeText(stats.protocolAddress).catch(() => {})
    setCopiedAddr(true)
    setTimeout(() => setCopiedAddr(false), 1800)
  }

  if (checking) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 size={22} className="animate-spin text-text-3" />
      </div>
    )
  }

  if (!isAdmin) return null

  const tx = stats?.txStats

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-5xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <p className="font-mono text-[10px] tracking-[0.2em] text-text-3 uppercase mb-1">Protocol</p>
        <div className="flex items-center gap-3">
          <h1 className="font-display font-bold text-2xl text-text-1">Analytics</h1>
          <span
            className="px-2 py-0.5 rounded-md font-mono text-[10px] tracking-widest uppercase"
            style={{ background: 'var(--accent-dim)', color: 'var(--color-accent)', border: '1px solid var(--accent-border)' }}
          >
            Admin
          </span>
        </div>
      </div>

      {loading && !stats ? (
        <div className="flex items-center justify-center h-48">
          <Loader2 size={22} className="animate-spin text-text-3" />
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          {/* Metric cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
            <StatCard label="Total users" value={(stats?.users ?? 0).toLocaleString()} icon={Users} />
            <StatCard label="Transactions" value={(tx?.total_txs ?? 0).toLocaleString()} sub={`${tx?.completed ?? 0} completed`} icon={ArrowDownUp} />
            <StatCard label="USDC volume" value={`$${formatUSDC(tx?.total_usdc ?? 0)}`} sub="all types" icon={TrendingUp} />
            <StatCard label="Fees earned" value={`$${formatUSDC(tx?.fees_usdc ?? 0)}`} sub="1.5% on sells" icon={DollarSign} accent />
          </div>

          {/* Transaction breakdown */}
          <div
            className="rounded-2xl p-5 mb-6"
            style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-4">Breakdown</p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
              {[
                { label: 'Sells',      val: tx?.sells ?? 0 },
                { label: 'Sends',      val: tx?.sends ?? 0 },
                { label: 'Deposits',   val: tx?.deposits ?? 0 },
                { label: 'Pending',    val: tx?.pending ?? 0 },
                { label: 'Processing', val: tx?.processing ?? 0 },
                { label: 'Failed',     val: tx?.failed ?? 0 },
              ].map(({ label, val }) => (
                <div key={label}>
                  <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-1">{label}</p>
                  <p className="text-text-1 font-semibold tabular">{val.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Protocol wallet + withdrawal / Grant admin */}
          <div className="grid md:grid-cols-2 gap-6 mb-6">
            {/* Protocol wallet & withdrawal */}
            <div
              className="rounded-2xl p-5"
              style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-4">Withdraw Fees</p>

              {stats?.protocolAddress ? (
                <div className="mb-4 p-3 rounded-xl" style={{ background: 'var(--color-elevated)' }}>
                  <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-1">Protocol wallet</p>
                  <div className="flex items-center gap-2">
                    <p className="font-mono text-xs text-text-2 flex-1 truncate">{stats.protocolAddress}</p>
                    <button onClick={copyAddr} className="text-text-3 hover:text-text-1 transition-colors flex-shrink-0">
                      {copiedAddr ? <Check size={13} style={{ color: 'var(--color-accent)' }} /> : <Copy size={13} />}
                    </button>
                    <a
                      href={`https://testnet.arcscan.app/address/${stats.protocolAddress}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-text-3 hover:text-accent transition-colors flex-shrink-0"
                    >
                      <ExternalLink size={13} />
                    </a>
                  </div>
                  <div className="flex items-center gap-4 mt-2">
                    <div>
                      <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Balance</p>
                      <p className="text-text-1 font-semibold tabular">{formatUSDC(stats.protocolBalance)} USDC</p>
                    </div>
                    <div>
                      <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Fees earned</p>
                      <p className="tabular font-semibold" style={{ color: 'var(--color-accent)' }}>{formatUSDC(tx?.fees_usdc ?? 0)} USDC</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mb-4 p-3 rounded-xl text-text-3 text-xs" style={{ background: 'var(--color-elevated)' }}>
                  Protocol wallet not configured (ARC_DEPLOYER_PRIVATE_KEY missing)
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase block mb-1">Amount (USDC)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    value={withdrawAmount}
                    onChange={e => setWithdrawAmount(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm text-text-1 outline-none font-mono"
                    style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}
                  />
                </div>
                <div>
                  <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase block mb-1">Destination address</label>
                  <input
                    type="text"
                    placeholder="0x..."
                    value={withdrawTo}
                    onChange={e => setWithdrawTo(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm text-text-1 outline-none font-mono"
                    style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}
                  />
                </div>
                {withdrawMsg && (
                  <p className={`text-xs font-mono ${withdrawMsg.ok ? 'text-accent' : 'text-danger'}`}>
                    {withdrawMsg.ok ? '✓ ' : '✗ '}{withdrawMsg.text}
                  </p>
                )}
                <button
                  onClick={handleWithdraw}
                  disabled={withdrawLoading || !withdrawAmount || !withdrawTo || !stats?.protocolAddress}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ background: 'var(--color-accent)', color: 'var(--color-bg)' }}
                >
                  {withdrawLoading ? 'Sending…' : 'Withdraw Fees'}
                </button>
              </div>
            </div>

            {/* Grant admin */}
            <div
              className="rounded-2xl p-5"
              style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2 mb-4">
                <ShieldCheck size={14} style={{ color: 'var(--color-accent)' }} />
                <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Grant Admin Access</p>
              </div>
              <p className="text-text-3 text-xs mb-4">
                Enter the email of a registered send-am user to grant them admin privileges.
              </p>
              <div className="space-y-3">
                <input
                  type="email"
                  placeholder="user@example.com"
                  value={grantEmail}
                  onChange={e => setGrantEmail(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm text-text-1 outline-none"
                  style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}
                  onKeyDown={e => e.key === 'Enter' && handleGrant()}
                />
                {grantMsg && (
                  <p className={`text-xs font-mono ${grantMsg.ok ? 'text-accent' : 'text-danger'}`}>
                    {grantMsg.ok ? '✓ ' : '✗ '}{grantMsg.text}
                  </p>
                )}
                <button
                  onClick={handleGrant}
                  disabled={grantLoading || !grantEmail}
                  className="w-full py-2.5 rounded-xl text-sm font-semibold transition-all hover:opacity-90 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                  style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)', color: 'var(--color-text-1)' }}
                >
                  {grantLoading ? 'Granting…' : 'Grant Admin Access'}
                </button>
              </div>

              {/* Warning */}
              <div
                className="mt-4 p-3 rounded-xl flex gap-2"
                style={{ background: 'var(--warning-dim)', border: '1px solid rgba(184,134,11,0.2)' }}
              >
                <AlertTriangle size={13} style={{ color: 'var(--color-warning)', flexShrink: 0, marginTop: 1 }} />
                <p className="text-[11px]" style={{ color: 'var(--color-warning)' }}>
                  Admin users can see all protocol data and withdraw fees. Grant access only to trusted parties.
                </p>
              </div>
            </div>
          </div>

          {/* Recent transactions (all users) */}
          <div
            className="rounded-2xl p-5 mb-6"
            style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-4">Recent Transactions (all users)</p>
            {stats?.recentTxs?.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      {['User', 'Type', 'USDC', 'Status', 'Date', 'Tx'].map(h => (
                        <th key={h} className="pb-2 text-left font-mono text-[9px] tracking-widest text-text-3 uppercase pr-4 last:pr-0">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.recentTxs.map(tx => (
                      <tr
                        key={tx.id}
                        className="border-b"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <td className="py-2.5 pr-4 text-text-2 max-w-[140px] truncate">{tx.email || tx.user_id.slice(0, 12) + '…'}</td>
                        <td className="py-2.5 pr-4">
                          <span className="font-mono text-[9px] tracking-widest uppercase text-text-3">{tx.tx_type}</span>
                        </td>
                        <td className="py-2.5 pr-4 tabular text-text-1 font-medium">{formatUSDC(Number(tx.usdc_amount))}</td>
                        <td className="py-2.5 pr-4">
                          <span
                            className="font-mono text-[9px] tracking-widest uppercase"
                            style={{
                              color: tx.status === 'completed' ? 'var(--color-success)'
                                : tx.status === 'failed' ? 'var(--color-danger)'
                                : tx.status === 'processing' ? 'var(--color-warning)'
                                : 'var(--color-text-3)',
                            }}
                          >
                            {tx.status}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 text-text-3 whitespace-nowrap">{formatDate(tx.created_at)}</td>
                        <td className="py-2.5">
                          {tx.tx_hash ? (
                            <a
                              href={`https://testnet.arcscan.app/tx/${tx.tx_hash}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-text-3 hover:text-accent transition-colors"
                            >
                              <ExternalLink size={12} />
                            </a>
                          ) : <span className="text-text-3">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-text-3 text-sm text-center py-6">No transactions yet</p>
            )}
          </div>

          {/* Admin action log */}
          <div
            className="rounded-2xl p-5"
            style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-4">Admin Log</p>
            {logs.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                      {['Admin', 'Action', 'Details', 'Date'].map(h => (
                        <th key={h} className="pb-2 text-left font-mono text-[9px] tracking-widest text-text-3 uppercase pr-4 last:pr-0">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map(log => {
                      let details = ''
                      try {
                        const parsed = JSON.parse(log.details)
                        details = parsed.targetEmail ?? (parsed.txHash ? `Tx: ${String(parsed.txHash).slice(0, 10)}…` : JSON.stringify(parsed))
                      } catch { details = log.details }
                      return (
                        <tr key={log.id} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                          <td className="py-2.5 pr-4 text-text-2 max-w-[140px] truncate">{log.admin_email}</td>
                          <td className="py-2.5 pr-4">
                            <span className="font-mono text-[9px] tracking-widest uppercase text-text-1">
                              {ACTION_LABELS[log.action] ?? log.action}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 text-text-3 max-w-[180px] truncate">{details}</td>
                          <td className="py-2.5 text-text-3 whitespace-nowrap">{formatDate(log.created_at)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-text-3 text-sm text-center py-6">No admin actions logged yet</p>
            )}
          </div>
        </motion.div>
      )}
    </div>
  )
}
