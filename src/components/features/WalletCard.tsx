'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Copy, Check, ExternalLink, ArrowDownUp, X, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatUSDC, formatNGN, usdcToNgn, truncateAddress } from '@/lib/utils'
import Link from 'next/link'
import { useWallets } from '@privy-io/react-auth'
import { fetchArcUsdcBalance } from '@/lib/balance'
import { cacheGet, cacheSet } from '@/lib/cache'

const ARC_EXPLORER = 'https://testnet.arcscan.app/address'
const ARC_FAUCET = 'https://faucet.circle.com'

function AnimatedNumber({ value, duration = 1.2 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(value)

  useEffect(() => {
    const start = Date.now()
    const end = start + duration * 1000
    const startVal = display
    const raf = requestAnimationFrame(function tick() {
      const now = Date.now()
      const progress = Math.min((now - start) / (end - start), 1)
      const ease = 1 - Math.pow(2, -10 * progress)
      setDisplay(startVal + (value - startVal) * ease)
      if (progress < 1) requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, duration])

  return <>{formatUSDC(display)}</>
}

function FundModal({ address, onClose }: { address: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)

  const copy = () => {
    navigator.clipboard.writeText(address).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(6,6,18,0.88)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-text-1 font-display font-bold text-lg">Fund wallet</h3>
          <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors">
            <X size={18} />
          </button>
        </div>

        <p className="text-text-3 text-sm mb-5">
          Send USDC to your Arc wallet on the Arc Testnet to fund your account.
        </p>

        <div className="rounded-xl p-4 mb-4" style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.06)' }}>
          <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-2">Your Arc wallet address</p>
          <p className="font-mono text-xs text-text-1 break-all leading-relaxed mb-3">{address}</p>
          <button
            onClick={copy}
            className="flex items-center gap-2 text-xs font-medium transition-colors"
            style={{ color: copied ? '#00E599' : '#6C6C74' }}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? 'Copied!' : 'Copy address'}
          </button>
        </div>

        <div className="rounded-xl p-4 mb-5 space-y-2" style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.06)' }}>
          <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-2">Network details</p>
          {[
            { label: 'Network', value: 'Arc Testnet' },
            { label: 'Chain ID', value: '5042002' },
            { label: 'RPC', value: 'rpc.testnet.arc.network' },
            { label: 'Token', value: 'USDC (native)' },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between">
              <span className="text-text-3 text-xs">{label}</span>
              <span className="text-text-2 text-xs font-mono">{value}</span>
            </div>
          ))}
        </div>

        <a
          href={ARC_FAUCET}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full py-3 rounded-xl text-sm font-medium transition-colors"
          style={{ background: 'rgba(0,229,153,0.08)', border: '1px solid rgba(0,229,153,0.2)', color: '#00E599' }}
        >
          <ExternalLink size={14} />
          Get testnet USDC from faucet
        </a>
      </motion.div>
    </motion.div>
  )
}

export function WalletCard() {
  const [copied, setCopied] = useState(false)
  const [showFund, setShowFund] = useState(false)
  const [balance, setBalance] = useState(0)
  const [balanceLoading, setBalanceLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const { wallets } = useWallets()
  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')
  const walletAddress = embeddedWallet?.address ?? ''

  // Serve cached balance immediately to suppress spinner
  useEffect(() => {
    if (!walletAddress) return
    const cached = cacheGet<number>(`balance:${walletAddress}`)
    if (cached !== null) { setBalance(cached); setBalanceLoading(false) }
  }, [walletAddress])

  const loadBalance = useCallback(async (showRefresh = false) => {
    if (!walletAddress) { setBalanceLoading(false); return }
    if (showRefresh) setRefreshing(true)
    try {
      const bal = await fetchArcUsdcBalance(walletAddress)
      setBalance(bal)
      cacheSet(`balance:${walletAddress}`, bal, 30_000)
    } finally {
      setBalanceLoading(false)
      setRefreshing(false)
    }
  }, [walletAddress])

  useEffect(() => {
    loadBalance()
  }, [loadBalance])

  // Poll every 30s
  useEffect(() => {
    if (!walletAddress) return
    const t = setInterval(() => loadBalance(), 30_000)
    return () => clearInterval(t)
  }, [walletAddress, loadBalance])

  const copyAddress = () => {
    if (!walletAddress) return
    navigator.clipboard.writeText(walletAddress).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        className="relative overflow-hidden rounded-2xl p-6"
        style={{
          backgroundImage: `
            radial-gradient(circle at 10% 90%, rgba(0,229,153,0.1) 0%, transparent 50%),
            radial-gradient(circle at 90% 10%, rgba(99,102,241,0.07) 0%, transparent 50%),
            linear-gradient(135deg, #0F1729 0%, #0A1421 100%)
          `,
          border: '1px solid rgba(255,255,255,0.07)',
        }}
      >
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage: 'linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />

        <div className="relative">
          <div className="flex items-start justify-between mb-6">
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] text-text-3 uppercase mb-3">USDC Balance</p>
              <div className="flex items-baseline gap-2">
                {balanceLoading ? (
                  <span className="text-text-3 font-display font-bold tabular animate-pulse" style={{ fontSize: '2.6rem', lineHeight: 1 }}>—</span>
                ) : (
                  <span className="text-text-1 font-display font-bold tabular" style={{ fontSize: '2.6rem', lineHeight: 1 }}>
                    <AnimatedNumber value={balance} />
                  </span>
                )}
                <span className="text-text-3 text-base font-mono">USDC</span>
              </div>
              <p className="text-text-3 text-sm mt-1.5">
                ≈ <span className="text-text-2">₦{formatNGN(usdcToNgn(balance))}</span> NGN
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div
                className="px-3 py-1.5 rounded-lg"
                style={{ background: 'rgba(0,229,153,0.08)', border: '1px solid rgba(0,229,153,0.15)' }}
              >
                <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Rate</p>
                <p className="text-accent text-sm font-semibold tabular">₦1,670</p>
              </div>
              <button
                onClick={() => loadBalance(true)}
                disabled={refreshing || balanceLoading}
                className="text-text-3 hover:text-text-2 transition-colors disabled:opacity-40"
                title="Refresh balance"
              >
                <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          <button onClick={copyAddress} className="flex items-center gap-2 mb-5 group" disabled={!walletAddress}>
            <span className="font-mono text-xs text-text-3 group-hover:text-text-2 transition-colors">
              {walletAddress ? truncateAddress(walletAddress, 10) : '—'}
            </span>
            {copied
              ? <Check size={12} style={{ color: '#00E599' }} />
              : <Copy size={12} className="text-text-3 group-hover:text-text-2 transition-colors" />
            }
          </button>

          <div className="flex gap-3">
            <Link href="/sell" className="flex-1">
              <Button fullWidth size="md">
                <ArrowDownUp size={15} /> Sell USDC
              </Button>
            </Link>
            <Button variant="secondary" size="md" className="flex-shrink-0" onClick={() => setShowFund(true)}>
              Fund
            </Button>
            <a
              href={walletAddress ? `${ARC_EXPLORER}/${walletAddress}` : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className={!walletAddress ? 'pointer-events-none opacity-40' : ''}
            >
              <Button variant="secondary" size="md" className="flex-shrink-0 px-3" disabled={!walletAddress}>
                <ExternalLink size={15} />
              </Button>
            </a>
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {showFund && (
          <FundModal address={walletAddress} onClose={() => setShowFund(false)} />
        )}
      </AnimatePresence>
    </>
  )
}
