'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Copy, Check, ExternalLink, ArrowDownUp, Plus } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatUSDC, formatNGN, usdcToNgn, MOCK_BALANCE_USDC, truncateAddress } from '@/lib/utils'
import Link from 'next/link'
import { useWallets } from '@privy-io/react-auth'

// Animated number counter
function AnimatedNumber({ value, duration = 1.2 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const end = start + duration * 1000
    const raf = requestAnimationFrame(function tick() {
      const now = Date.now()
      const progress = Math.min((now - start) / (end - start), 1)
      // Ease out expo
      const ease = 1 - Math.pow(2, -10 * progress)
      setDisplay(value * ease)
      if (progress < 1) requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [value, duration])

  return <>{formatUSDC(display)}</>
}

export function WalletCard() {
  const [copied, setCopied] = useState(false)
  const { wallets } = useWallets()
  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')
  const walletAddress = embeddedWallet?.address ?? ''

  const copyAddress = () => {
    if (!walletAddress) return
    navigator.clipboard.writeText(walletAddress).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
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
      {/* Subtle grid overlay */}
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
              <span className="text-text-1 font-display font-bold tabular" style={{ fontSize: '2.6rem', lineHeight: 1 }}>
                <AnimatedNumber value={MOCK_BALANCE_USDC} />
              </span>
              <span className="text-text-3 text-base font-mono">USDC</span>
            </div>
            <p className="text-text-3 text-sm mt-1.5">
              ≈ <span className="text-text-2">₦{formatNGN(usdcToNgn(MOCK_BALANCE_USDC))}</span> NGN
            </p>
          </div>

          {/* Rate badge */}
          <div
            className="px-3 py-1.5 rounded-lg"
            style={{ background: 'rgba(0,229,153,0.08)', border: '1px solid rgba(0,229,153,0.15)' }}
          >
            <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Rate</p>
            <p className="text-accent text-sm font-semibold tabular">₦1,670</p>
          </div>
        </div>

        {/* Wallet address */}
        <button
          onClick={copyAddress}
          className="flex items-center gap-2 mb-5 group"
        >
          <span className="font-mono text-xs text-text-3 group-hover:text-text-2 transition-colors">
            {truncateAddress(walletAddress, 10)}
          </span>
          {copied
            ? <Check size={12} style={{ color: '#00E599' }} />
            : <Copy size={12} className="text-text-3 group-hover:text-text-2 transition-colors" />
          }
        </button>

        {/* Actions */}
        <div className="flex gap-3">
          <Link href="/sell" className="flex-1">
            <Button fullWidth size="md">
              <ArrowDownUp size={15} /> Sell USDC
            </Button>
          </Link>
          <Button variant="secondary" size="md" className="flex-shrink-0">
            <Plus size={15} />
            Fund
          </Button>
          <Button variant="secondary" size="md" className="flex-shrink-0 px-3">
            <ExternalLink size={15} />
          </Button>
        </div>
      </div>
    </motion.div>
  )
}
