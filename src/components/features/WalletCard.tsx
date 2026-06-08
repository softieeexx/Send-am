'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRate } from '@/lib/useRate'
import { motion, AnimatePresence } from 'framer-motion'
import { Copy, Check, ExternalLink, ArrowDownUp, X, RefreshCw, Send, Bookmark, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatUSDC, formatNGN, usdcToNgn, truncateAddress } from '@/lib/utils'
import Link from 'next/link'
import { useWallets, usePrivy } from '@privy-io/react-auth'
import { fetchArcUsdcBalance } from '@/lib/balance'
import { cacheGet, cacheSet, cacheDel, cacheClearByPrefix } from '@/lib/cache'
import { createWalletClient, custom, parseEther, isAddress } from 'viem'
import { arcTestnet } from '@/providers/Providers'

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

interface Beneficiary { id: string; name: string; address: string }

function SendModal({
  userId,
  walletAddress,
  embeddedWallet,
  balance,
  onClose,
  onSent,
}: {
  userId: string
  walletAddress: string
  embeddedWallet: unknown
  balance: number
  onClose: () => void
  onSent: () => void
}) {
  const [toAddress, setToAddress] = useState('')
  const [amount, setAmount] = useState('')
  const [step, setStep] = useState<'form' | 'confirm' | 'sending' | 'done' | 'error'>('form')
  const [errorMsg, setErrorMsg] = useState('')
  const [txHash, setTxHash] = useState('')

  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])
  const [selectedBeneficiary, setSelectedBeneficiary] = useState<string | null>(null)
  const [saveName, setSaveName] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [justSaved, setJustSaved] = useState(false)

  useEffect(() => {
    if (!userId) return
    fetch(`/api/beneficiaries?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => setBeneficiaries(Array.isArray(data) ? data : []))
      .catch(() => {})
  }, [userId])

  const parsedAmount = parseFloat(amount) || 0
  const addressValid = isAddress(toAddress)
  const amountValid = parsedAmount > 0 && parsedAmount <= balance
  const canSubmit = addressValid && amountValid
  const alreadySaved = beneficiaries.some(b => b.address.toLowerCase() === toAddress.toLowerCase())

  const selectBeneficiary = (b: Beneficiary) => {
    setToAddress(b.address)
    setSelectedBeneficiary(b.id)
  }

  const removeBeneficiary = async (id: string) => {
    setBeneficiaries(prev => prev.filter(b => b.id !== id))
    await fetch('/api/beneficiaries', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, beneficiaryId: id }),
    }).catch(() => {})
  }

  const saveBeneficiary = async () => {
    if (!saveName.trim() || !toAddress) return
    setIsSaving(true)
    try {
      const res = await fetch('/api/beneficiaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, name: saveName.trim(), address: toAddress }),
      })
      if (res.ok) {
        const { id } = await res.json()
        setBeneficiaries(prev => [{ id, name: saveName.trim(), address: toAddress }, ...prev])
        setJustSaved(true)
      }
    } catch {}
    setIsSaving(false)
  }

  const handleSend = async () => {
    setStep('sending')
    try {
      const provider = await (embeddedWallet as any).getEthereumProvider()
      const walletClient = createWalletClient({
        account: walletAddress as `0x${string}`,
        chain: arcTestnet,
        transport: custom(provider),
      })
      const hash = await walletClient.sendTransaction({
        to: toAddress as `0x${string}`,
        value: parseEther(amount),
      })
      setTxHash(hash)
      await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          usdcAmount: parsedAmount,
          txHash: hash,
          txType: 'send',
          toAddress,
        }),
      }).catch(() => {})
      setStep('done')
      onSent()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      if (msg.toLowerCase().includes('reject') || msg.toLowerCase().includes('denied')) {
        setErrorMsg('Transaction rejected.')
      } else {
        setErrorMsg('Transaction failed. Check your balance and try again.')
      }
      setStep('error')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:px-4 pb-16 sm:pb-0"
      style={{ background: 'rgba(6,6,18,0.88)' }}
      onClick={step === 'sending' ? undefined : onClose}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-6 overflow-y-auto max-h-[80vh] sm:max-h-[90vh]"
        style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-text-1 font-display font-bold text-lg">Send USDC</h3>
          {step !== 'sending' && (
            <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors">
              <X size={18} />
            </button>
          )}
        </div>

        {/* Form */}
        {(step === 'form' || step === 'confirm') && (
          <>
            {/* Beneficiary list */}
            {beneficiaries.length > 0 && step === 'form' && (
              <div className="mb-4">
                <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-2">Saved addresses</p>
                <div className="flex flex-wrap gap-2">
                  {beneficiaries.map(b => (
                    <div
                      key={b.id}
                      className="flex items-center gap-1 rounded-lg overflow-hidden"
                      style={{
                        background: selectedBeneficiary === b.id ? 'rgba(0,229,153,0.1)' : '#141428',
                        border: selectedBeneficiary === b.id ? '1px solid rgba(0,229,153,0.3)' : '1px solid rgba(255,255,255,0.07)',
                      }}
                    >
                      <button
                        className="pl-2.5 pr-1.5 py-1.5 text-xs font-medium transition-colors"
                        style={{ color: selectedBeneficiary === b.id ? '#00E599' : '#A0A0AB' }}
                        onClick={() => selectBeneficiary(b)}
                      >
                        {b.name}
                      </button>
                      <button
                        className="pr-2 py-1.5 text-text-3 hover:text-danger transition-colors"
                        onClick={() => removeBeneficiary(b.id)}
                        title="Remove"
                      >
                        <Trash2 size={10} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mb-4">
              <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase block mb-2">
                Recipient address
              </label>
              <input
                className="w-full rounded-xl px-4 py-3 text-sm font-mono text-text-1 outline-none transition-colors"
                style={{
                  background: '#141428',
                  border: `1px solid ${toAddress && !addressValid ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.08)'}`,
                }}
                placeholder="0x…"
                value={toAddress}
                onChange={e => { setToAddress(e.target.value.trim()); setSelectedBeneficiary(null) }}
                disabled={step === 'confirm'}
              />
              {toAddress && !addressValid && (
                <p className="text-red-400 text-xs mt-1.5 font-mono">Invalid EVM address</p>
              )}
            </div>

            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase">
                  Amount (USDC)
                </label>
                <button
                  onClick={() => setAmount(String(Math.floor(balance * 100) / 100))}
                  className="font-mono text-[9px] tracking-widest uppercase transition-colors"
                  style={{ color: '#00E599' }}
                  disabled={step === 'confirm'}
                >
                  Max: {formatUSDC(balance)}
                </button>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                className="w-full rounded-xl px-4 py-3 text-sm font-mono text-text-1 outline-none transition-colors"
                style={{
                  background: '#141428',
                  border: `1px solid ${amount && !amountValid ? 'rgba(239,68,68,0.5)' : 'rgba(255,255,255,0.08)'}`,
                }}
                placeholder="0.00"
                value={amount}
                onChange={e => setAmount(e.target.value)}
                disabled={step === 'confirm'}
              />
              {amount && !amountValid && (
                <p className="text-red-400 text-xs mt-1.5 font-mono">
                  {parsedAmount <= 0 ? 'Enter an amount' : 'Insufficient balance'}
                </p>
              )}
            </div>

            {step === 'confirm' && (
              <div
                className="rounded-xl p-4 mb-5 space-y-2"
                style={{ background: '#141428', border: '1px solid rgba(0,229,153,0.2)' }}
              >
                <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-3">Confirm transfer</p>
                <div className="flex justify-between">
                  <span className="text-text-3 text-xs">To</span>
                  <span className="text-text-2 text-xs font-mono">{truncateAddress(toAddress, 10)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-3 text-xs">Amount</span>
                  <span className="text-text-1 text-xs font-mono font-semibold">{formatUSDC(parsedAmount)} USDC</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-3 text-xs">Remaining balance</span>
                  <span className="text-text-2 text-xs font-mono">{formatUSDC(balance - parsedAmount)} USDC</span>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              {step === 'form' ? (
                <>
                  <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>Cancel</Button>
                  <Button size="md" className="flex-1" onClick={() => setStep('confirm')} disabled={!canSubmit}>Review</Button>
                </>
              ) : (
                <>
                  <Button variant="secondary" size="md" className="flex-1" onClick={() => setStep('form')}>Back</Button>
                  <Button size="md" className="flex-1" onClick={handleSend}>Send now</Button>
                </>
              )}
            </div>
          </>
        )}

        {/* Sending */}
        {step === 'sending' && (
          <div className="flex flex-col items-center py-8 gap-4">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              className="w-10 h-10 rounded-full border-2"
              style={{ borderColor: 'rgba(0,229,153,0.2)', borderTopColor: '#00E599' }}
            />
            <p className="text-text-2 text-sm">Broadcasting transaction…</p>
          </div>
        )}

        {/* Done */}
        {step === 'done' && (
          <div className="flex flex-col items-center text-center">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center mb-4"
              style={{ background: 'rgba(0,229,153,0.12)' }}
            >
              <Check size={22} style={{ color: '#00E599' }} />
            </div>
            <p className="text-text-1 font-semibold mb-1">Sent successfully</p>
            <p className="text-text-3 text-xs font-mono break-all mb-1">{txHash.slice(0, 18)}…</p>
            <a
              href={`https://testnet.arcscan.app/tx/${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-mono transition-colors flex items-center gap-1 mb-5"
              style={{ color: '#00E599' }}
            >
              View on ArcScan <ExternalLink size={11} />
            </a>

            {/* Save beneficiary prompt */}
            {!alreadySaved && !justSaved && (
              <div className="w-full rounded-xl p-4 mb-4"
                   style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.06)' }}>
                <div className="flex items-center gap-2 mb-3">
                  <Bookmark size={13} style={{ color: '#00E599' }} />
                  <p className="text-text-2 text-xs font-medium">Save this address?</p>
                </div>
                <div className="flex gap-2">
                  <input
                    className="flex-1 rounded-lg px-3 py-2 text-xs text-text-1 outline-none"
                    style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.08)' }}
                    placeholder="Give it a name…"
                    value={saveName}
                    onChange={e => setSaveName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && saveName.trim() && saveBeneficiary()}
                  />
                  <button
                    onClick={saveBeneficiary}
                    disabled={!saveName.trim() || isSaving}
                    className="px-3 py-2 rounded-lg text-xs font-medium transition-opacity disabled:opacity-40"
                    style={{ background: 'rgba(0,229,153,0.12)', color: '#00E599', border: '1px solid rgba(0,229,153,0.2)' }}
                  >
                    Save
                  </button>
                </div>
              </div>
            )}
            {justSaved && (
              <div className="w-full flex items-center gap-2 justify-center mb-4 text-xs"
                   style={{ color: '#00E599' }}>
                <Check size={12} /> Address saved as <span className="font-medium">{saveName}</span>
              </div>
            )}

            <Button size="md" className="w-full" onClick={onClose}>Done</Button>
          </div>
        )}

        {/* Error */}
        {step === 'error' && (
          <div className="flex flex-col items-center py-6 gap-4 text-center">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(239,68,68,0.1)' }}
            >
              <X size={22} style={{ color: '#EF4444' }} />
            </div>
            <div>
              <p className="text-text-1 font-semibold mb-1">Transfer failed</p>
              <p className="text-text-3 text-xs">{errorMsg}</p>
            </div>
            <div className="flex gap-3 w-full mt-2">
              <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button size="md" className="flex-1" onClick={() => setStep('form')}>Try again</Button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  )
}

export function WalletCard({ onActivityUpdate }: { onActivityUpdate?: () => void } = {}) {
  const [copied, setCopied] = useState(false)
  const [showFund, setShowFund] = useState(false)
  const [showSend, setShowSend] = useState(false)
  const [balance, setBalance] = useState(0)
  const [balanceLoading, setBalanceLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const { rate, liveRate } = useRate()
  const { wallets } = useWallets()
  const { user } = usePrivy()
  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')
  const walletAddress = embeddedWallet?.address ?? ''
  const userId = user?.id ?? ''

  // Serve cached balance immediately to suppress spinner
  useEffect(() => {
    if (!walletAddress) return
    const cached = cacheGet<number>(`balance:${walletAddress}`)
    if (cached !== null) { setBalance(cached); setBalanceLoading(false) }
  }, [walletAddress])

  const syncDeposits = useCallback(async () => {
    if (!userId || !walletAddress) return
    try {
      const res = await fetch('/api/deposits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, walletAddress }),
      })
      const data = await res.json()
      if (data.synced > 0) {
        cacheClearByPrefix(`txns:${userId}`)
        onActivityUpdate?.()
      }
    } catch {}
  }, [userId, walletAddress, onActivityUpdate])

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
    syncDeposits()
  }, [walletAddress, syncDeposits])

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
                  <span className="text-text-1 font-display font-bold tabular" style={{ fontSize: 'clamp(1.9rem, 8vw, 2.6rem)', lineHeight: 1 }}>
                    <AnimatedNumber value={balance} />
                  </span>
                )}
                <span className="text-text-3 text-base font-mono">USDC</span>
              </div>
              <p className="text-text-3 text-sm mt-1.5">
                ≈ <span className="text-text-2">₦{formatNGN(usdcToNgn(balance, rate))}</span> NGN
              </p>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div
                className="px-3 py-1.5 rounded-lg"
                style={{ background: 'rgba(0,229,153,0.08)', border: '1px solid rgba(0,229,153,0.15)' }}
              >
                <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Rate</p>
                <p className="text-accent text-sm font-semibold tabular">
                  {liveRate != null ? `₦${Math.round(liveRate).toLocaleString('en-NG')}` : '—'}
                </p>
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

          <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
            <Link href="/sell" className="sm:flex-1">
              <Button fullWidth size="md">
                <ArrowDownUp size={15} /> Sell USDC
              </Button>
            </Link>
            <div className="flex gap-2">
              <Button variant="secondary" size="md" className="flex-1 sm:flex-none" onClick={() => setShowSend(true)} disabled={!walletAddress || balance <= 0}>
                <Send size={14} /> Send
              </Button>
              <Button variant="secondary" size="md" className="flex-1 sm:flex-none" onClick={() => setShowFund(true)}>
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
        </div>
      </motion.div>

      <AnimatePresence>
        {showFund && (
          <FundModal address={walletAddress} onClose={() => setShowFund(false)} />
        )}
        {showSend && (
          <SendModal
            userId={userId}
            walletAddress={walletAddress}
            embeddedWallet={embeddedWallet}
            balance={balance}
            onClose={() => setShowSend(false)}
            onSent={() => {
              cacheDel(`balance:${walletAddress}`)
              cacheClearByPrefix(`txns:${userId}`)
              loadBalance(true)
              onActivityUpdate?.()
            }}
          />
        )}
      </AnimatePresence>
    </>
  )
}
