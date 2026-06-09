'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useRouter } from 'next/navigation'
import { usePrivy, useWallets } from '@privy-io/react-auth'
import {
  ChevronLeft,
  ArrowRight,
  Landmark,
  Check,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import {
  formatUSDC, formatNGN, usdcToNgn, calcFee, calcNetNgn,
} from '@/lib/utils'
import { useRate } from '@/lib/useRate'
import { createWalletClient, custom, parseEther } from 'viem'
import { arcTestnet } from '@/providers/Providers'
import { fetchArcUsdcBalance } from '@/lib/balance'
import { cacheGet, cacheSet, cacheDel, cacheClearByPrefix } from '@/lib/cache'

const TREASURY = (process.env.NEXT_PUBLIC_ARC_TREASURY_ADDRESS || '0x000000000000000000000000000000000000dEaD') as `0x${string}`

const slide = {
  enter: (d: number) => ({ x: d > 0 ? 64 : -64, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:  (d: number) => ({ x: d > 0 ? -64 : 64, opacity: 0 }),
}
const SPRING = { type: 'spring' as const, stiffness: 400, damping: 40 }
const STEPS = ['Amount', 'Bank', 'Confirm', 'Done']

interface BankAccount {
  id: string
  bank_name: string
  bank_code: string
  account_number: string
  account_name: string
  is_primary: boolean
}

function StepBar({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2 mb-8">
      {STEPS.map((s, i) => (
        <div key={s} className="flex items-center gap-2">
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono transition-all duration-350"
            style={{
              background: i < current ? 'var(--color-accent)' : i === current ? 'var(--accent-dim)' : 'var(--border-subtle)',
              border: i === current ? '1px solid var(--accent-border)' : '1px solid transparent',
              color: i < current ? 'var(--color-bg)' : i === current ? 'var(--color-accent)' : 'var(--color-text-3)',
            }}
          >
            {i < current ? <Check size={12} /> : i + 1}
          </div>
          <span className="text-xs font-mono hidden sm:block" style={{ color: i === current ? 'var(--color-text-2)' : 'var(--color-text-3)' }}>
            {s}
          </span>
          {i < STEPS.length - 1 && (
            <div className="w-6 h-px transition-colors duration-300"
                 style={{ background: i < current ? 'var(--color-accent)' : 'var(--border-subtle)' }} />
          )}
        </div>
      ))}
    </div>
  )
}

function AmountStep({
  amount, setAmount, balance, rate, onNext,
}: {
  amount: string; setAmount: (v: string) => void; balance: number; rate: number; onNext: () => void
}) {
  const usdc = parseFloat(amount) || 0
  const valid = usdc >= 3 && usdc <= balance
  const tooSmall = usdc > 0 && usdc < 3
  const tooBig = usdc > balance && balance > 0

  return (
    <div>
      <h2 className="text-text-1 font-display font-bold text-xl mb-1">How much to send?</h2>
      <p className="text-text-3 text-sm mb-8">Enter the USDC amount you want to convert to naira.</p>

      <div className="rounded-2xl p-5 mb-3" style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
        <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-3">You send</p>
        <div className="flex items-baseline gap-3">
          <input
            type="number"
            value={amount}
            onChange={e => setAmount(e.target.value)}
            placeholder="0.00"
            min={3}
            max={balance}
            className="flex-1 bg-transparent text-text-1 font-display font-bold tabular outline-none placeholder:text-text-3"
            style={{ fontSize: 'clamp(2rem, 9vw, 2.8rem)', lineHeight: 1 }}
          />
          <span className="text-text-3 font-mono text-lg flex-shrink-0">USDC</span>
        </div>
        <div className="mt-4 pt-4 flex items-center justify-between" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase">You receive</p>
          <div className="text-right">
            <p className="text-text-1 font-semibold tabular">
              {usdc > 0 ? `₦${formatNGN(calcNetNgn(usdc, rate))}` : '—'}
            </p>
            <p className="text-text-3 text-xs">after 1.5% fee</p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-5">
        <span className="text-text-3 text-xs font-mono">
          Balance: <span className="text-text-2">{formatUSDC(balance)} USDC</span>
        </span>
        <div className="flex gap-2">
          {[25, 50, 100].map(pct => (
            <button
              key={pct}
              onClick={() => setAmount(String(Math.floor(balance * pct / 100)))}
              className="px-2.5 py-1 rounded-lg font-mono text-xs transition-colors hover:bg-elevated"
              style={{ background: 'var(--border-subtle)', color: 'var(--color-text-3)' }}
            >
              {pct}%
            </button>
          ))}
          <button
            onClick={() => setAmount(String(balance))}
            className="px-2.5 py-1 rounded-lg font-mono text-xs text-accent transition-colors hover:bg-elevated"
            style={{ background: 'var(--accent-dim)' }}
          >
            Max
          </button>
        </div>
      </div>

      {tooSmall && (
        <div className="flex items-center gap-2 text-warning text-xs mb-4"><AlertCircle size={12} /> Minimum sell is 3 USDC</div>
      )}
      {tooBig && (
        <div className="flex items-center gap-2 text-danger text-xs mb-4"><AlertCircle size={12} /> Exceeds your balance</div>
      )}

      <Button fullWidth disabled={!valid} onClick={onNext}>
        Continue <ArrowRight size={14} />
      </Button>
    </div>
  )
}

function BankStep({
  banks, loading, selected, setSelected, onNext, onBack,
}: {
  banks: BankAccount[]; loading: boolean; selected: string | null;
  setSelected: (id: string) => void; onNext: () => void; onBack: () => void
}) {
  return (
    <div>
      <h2 className="text-text-1 font-display font-bold text-xl mb-1">Where to send?</h2>
      <p className="text-text-3 text-sm mb-8">Choose the bank account to receive naira.</p>

      {loading ? (
        <div className="flex items-center justify-center py-12 gap-2 text-text-3">
          <Loader2 size={16} className="animate-spin" /> Loading accounts…
        </div>
      ) : banks.length === 0 ? (
        <div className="text-center py-12">
          <Landmark size={28} className="text-text-3 mx-auto mb-3" />
          <p className="text-text-3 text-sm">No bank accounts added yet.</p>
          <a href="/settings" className="text-accent text-xs mt-2 inline-block hover:opacity-75 transition-opacity">
            Add one in Settings →
          </a>
        </div>
      ) : (
        <div className="space-y-3 mb-6">
          {banks.map(account => (
            <button
              key={account.id}
              onClick={() => setSelected(account.id)}
              className="w-full flex items-center gap-4 p-4 rounded-xl text-left transition-all duration-200"
              style={{
                background: selected === account.id ? 'var(--accent-dim)' : 'var(--color-elevated)',
                border: selected === account.id ? '1px solid var(--accent-border)' : '1px solid var(--border-subtle)',
              }}
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: selected === account.id ? 'var(--accent-dim)' : 'var(--border-subtle)' }}
              >
                <Landmark size={16} style={{ color: selected === account.id ? 'var(--color-accent)' : 'var(--color-text-3)' }} />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className="text-text-1 text-sm font-semibold">{account.bank_name}</p>
                  {account.is_primary && (
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded tracking-wide"
                          style={{ background: 'var(--accent-dim)', color: 'var(--color-accent)' }}>
                      Primary
                    </span>
                  )}
                </div>
                <p className="text-text-3 text-xs font-mono mt-0.5">•••• {account.account_number.slice(-4)}</p>
                <p className="text-text-2 text-xs mt-0.5">{account.account_name}</p>
              </div>
              {selected === account.id && (
                <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: 'var(--color-accent)' }}>
                  <Check size={11} style={{ color: 'var(--color-bg)' }} />
                </div>
              )}
            </button>
          ))}
        </div>
      )}

      <div className="flex gap-3">
        <Button variant="secondary" onClick={onBack} className="flex-shrink-0"><ChevronLeft size={15} /></Button>
        <Button fullWidth disabled={!selected || banks.length === 0} onClick={onNext}>
          Continue <ArrowRight size={14} />
        </Button>
      </div>
    </div>
  )
}

const LOCK_DURATION = 180

function ConfirmStep({
  amount, selectedBank, rate, onConfirm, onBack, confirming, error,
}: {
  amount: string; selectedBank: BankAccount | null; rate: number; onConfirm: () => void; onBack: () => void;
  confirming?: boolean; error?: string
}) {
  const [timeLeft, setTimeLeft] = useState(LOCK_DURATION)
  const expired = timeLeft === 0
  const usdc = parseFloat(amount) || 0

  useEffect(() => {
    const t = setInterval(() => setTimeLeft(s => (s <= 1 ? 0 : s - 1)), 1000)
    return () => clearInterval(t)
  }, [])

  const r = 28
  const circumference = 2 * Math.PI * r
  const progress = timeLeft / LOCK_DURATION
  const ringColor = timeLeft < 30 ? 'var(--color-danger)' : 'var(--color-accent)'
  const minutes = Math.floor(timeLeft / 60)
  const seconds = timeLeft % 60

  return (
    <div>
      <div className="flex items-start justify-between mb-8">
        <div>
          <h2 className="text-text-1 font-display font-bold text-xl mb-1">Confirm trade</h2>
          <p className="text-text-3 text-sm">Rate locked until you confirm</p>
        </div>
        <div className="relative w-16 h-16 flex-shrink-0">
          <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r={r} fill="none" stroke="var(--border-subtle)" strokeWidth="3" />
            <circle
              cx="32" cy="32" r={r} fill="none"
              stroke={expired ? 'var(--color-danger)' : ringColor} strokeWidth="3" strokeLinecap="round"
              strokeDasharray={circumference} strokeDashoffset={circumference * (1 - progress)}
              style={{ transition: 'stroke-dashoffset 1s linear, stroke 0.3s ease' }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="font-mono text-xs" style={{ color: expired ? 'var(--color-danger)' : 'var(--color-text-2)' }}>
              {expired ? '—:——' : `${minutes}:${String(seconds).padStart(2, '0')}`}
            </span>
          </div>
        </div>
      </div>

      <div className="rounded-xl p-4 mb-4 space-y-3" style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
        <div className="flex items-center justify-between">
          <span className="text-text-3 text-sm">You send</span>
          <span className="text-text-1 font-semibold tabular">{formatUSDC(usdc)} USDC</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-text-3 text-sm">Rate</span>
          <span className="text-text-1 font-semibold tabular">₦{formatNGN(rate)} / USDC</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-text-3 text-sm">Gross NGN</span>
          <span className="text-text-2 tabular">₦{formatNGN(usdcToNgn(usdc, rate))}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-text-3 text-sm">Fee (1.5%)</span>
          <span className="text-text-2 tabular">− ₦{formatNGN(calcFee(usdc, rate))}</span>
        </div>
        <div className="flex items-center justify-between pt-3" style={{ borderTop: '1px solid var(--border-subtle)' }}>
          <span className="text-text-2 text-sm font-medium">You receive</span>
          <span className="font-bold tabular" style={{ color: 'var(--color-accent)', fontSize: '1.15rem' }}>
            ₦{formatNGN(calcNetNgn(usdc, rate))}
          </span>
        </div>
      </div>

      {selectedBank && (
        <div className="flex items-center gap-3 p-4 rounded-xl mb-6" style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'var(--border-subtle)' }}>
            <Landmark size={15} className="text-text-3" />
          </div>
          <div>
            <p className="text-text-1 text-sm font-medium">{selectedBank.bank_name}</p>
            <p className="text-text-3 text-xs font-mono">•••• {selectedBank.account_number.slice(-4)}</p>
          </div>
        </div>
      )}

      {expired && (
        <div className="flex items-center gap-2 text-danger text-xs mb-4"><AlertCircle size={12} /> Rate expired. Go back and restart.</div>
      )}
      {error && (
        <div className="flex items-center gap-2 text-danger text-xs mb-4"><AlertCircle size={12} /> {error}</div>
      )}

      <div className="flex gap-3">
        <Button variant="secondary" onClick={onBack} className="flex-shrink-0" disabled={confirming}><ChevronLeft size={15} /></Button>
        <Button fullWidth onClick={onConfirm} disabled={expired || confirming}>
          {confirming ? <><span className="w-3.5 h-3.5 border-2 border-bg/40 border-t-bg rounded-full animate-spin" /> Processing…</> : 'Confirm trade'}
        </Button>
      </div>
    </div>
  )
}

function DoneStep({ amount, bankName, ngnAmount }: { amount: string; bankName: string; ngnAmount: number }) {
  const [phase, setPhase] = useState<'processing' | 'success'>('processing')
  const router = useRouter()
  const usdc = parseFloat(amount) || 0

  useEffect(() => {
    const t = setTimeout(() => setPhase('success'), 2800)
    return () => clearTimeout(t)
  }, [])

  return (
    <AnimatePresence mode="wait">
      {phase === 'processing' ? (
        <motion.div key="processing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          className="flex flex-col items-center justify-center py-10 text-center"
        >
          <div className="relative w-20 h-20 mb-6">
            {[0, 1, 2].map(i => (
              <div key={i} className="absolute inset-0 rounded-full pulse-ring"
                   style={{ background: 'var(--accent-dim)', animationDelay: `${i * 0.6}s` }} />
            ))}
            <div className="absolute inset-0 rounded-full flex items-center justify-center"
                 style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-border)' }}>
              <div className="w-6 h-6 border-2 rounded-full animate-spin"
                   style={{ borderColor: 'var(--accent-border)', borderTopColor: 'var(--color-accent)' }} />
            </div>
          </div>
          <h3 className="text-text-1 font-display font-bold text-xl mb-2">Processing your trade</h3>
          <p className="text-text-3 text-sm max-w-xs">Withdrawing USDC to treasury and initiating bank transfer.</p>
        </motion.div>
      ) : (
        <motion.div key="success" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col items-center justify-center py-10 text-center"
        >
          <motion.div
            initial={{ scale: 0 }} animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 20, delay: 0.1 }}
            className="w-20 h-20 rounded-full flex items-center justify-center mb-6"
            style={{ background: 'var(--accent-dim)', border: '2px solid var(--accent-border)' }}
          >
            <Check size={32} style={{ color: 'var(--color-accent)' }} />
          </motion.div>
          <h3 className="text-text-1 font-display font-bold text-xl mb-2">Trade confirmed</h3>
          <p className="text-text-3 text-sm mb-2">
            <span className="text-text-1 font-semibold">{formatUSDC(usdc)} USDC</span> sold.
          </p>
          <p className="text-text-3 text-sm mb-2">
            <span className="text-accent font-semibold">₦{formatNGN(ngnAmount)}</span> is on the way to {bankName}.
          </p>
          <p className="text-text-3 text-xs mt-1 mb-8">Usually arrives within 10 minutes.</p>
          <div className="flex flex-col gap-3 w-full">
            <Button fullWidth onClick={() => router.push('/history')}>View in history</Button>
            <Button variant="ghost" fullWidth onClick={() => router.push('/dashboard')}>Back to dashboard</Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

export function SellFlow() {
  const { user } = usePrivy()
  const { wallets } = useWallets()
  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')

  const { rate } = useRate()
  const [step, setStep]       = useState(0)
  const [direction, setDir]   = useState(1)
  const [amount, setAmount]   = useState('')
  const [banks, setBanks]     = useState<BankAccount[]>([])
  const [banksLoading, setBanksLoading] = useState(true)
  const [bankId, setBankId]   = useState<string | null>(null)
  const [ngnAmount, setNgnAmount] = useState(0)
  const [balance, setBalance] = useState(0)
  const [confirmError, setConfirmError] = useState('')
  const [confirming, setConfirming] = useState(false)

  const walletAddress = embeddedWallet?.address ?? ''

  useEffect(() => {
    if (!walletAddress) return
    const cached = cacheGet<number>(`balance:${walletAddress}`)
    if (cached !== null) setBalance(cached)
    fetchArcUsdcBalance(walletAddress).then(bal => {
      setBalance(bal)
      cacheSet(`balance:${walletAddress}`, bal, 30_000)
    }).catch(() => {})
  }, [walletAddress])

  useEffect(() => {
    if (!user?.id) return
    fetch(`/api/banks?userId=${encodeURIComponent(user.id)}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        const list: BankAccount[] = Array.isArray(data) ? data : []
        setBanks(list)
        const primary = list.find(b => b.is_primary) ?? list[0]
        if (primary) setBankId(primary.id)
      })
      .catch(() => setBanks([]))
      .finally(() => setBanksLoading(false))
  }, [user?.id])

  const selectedBank = banks.find(b => b.id === bankId) ?? null

  const go = (next: number) => { setDir(next > step ? 1 : -1); setStep(next) }

  const handleConfirm = async () => {
    const usdc = parseFloat(amount) || 0
    const ngn = calcNetNgn(usdc, rate)
    setNgnAmount(ngn)
    setConfirmError('')
    setConfirming(true)

    try {
      if (!embeddedWallet) throw new Error('Wallet not ready — please refresh.')
      if (!selectedBank) throw new Error('No bank account selected.')
      if (!user?.id) throw new Error('Not authenticated.')

      // Step 1: send USDC on-chain to treasury
      // Arc native USDC uses standard 10^18 wei units — parseEther converts correctly.
      const provider = await (embeddedWallet as any).getEthereumProvider()
      const walletClient = createWalletClient({
        account: walletAddress as `0x${string}`,
        chain: arcTestnet,
        transport: custom(provider),
      })

      let txHash = ''
      try {
        txHash = await walletClient.sendTransaction({
          to: TREASURY,
          value: parseEther(amount),
        })
      } catch (txErr: unknown) {
        const msg = txErr instanceof Error ? txErr.message : ''
        if (msg.toLowerCase().includes('reject') || msg.toLowerCase().includes('denied')) {
          throw new Error('Transaction rejected by wallet.')
        }
        throw new Error('On-chain transfer failed. Check your balance and try again.')
      }

      // Step 2: record in DB + bust caches
      await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          usdcAmount: usdc,
          ngnAmount: ngn,
          bankName: selectedBank.bank_name,
          accountTail: selectedBank.account_number.slice(-4),
          txHash,
        }),
      })

      cacheClearByPrefix(`txns:${user.id}:`)
      cacheDel(`balance:${walletAddress}`)

      go(3)
    } catch (err: unknown) {
      setConfirmError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setConfirming(false)
    }
  }

  return (
    <div className="min-h-[calc(100vh-0px)] flex flex-col items-center justify-center px-4 py-8 sm:py-10">
      <div className="w-full max-w-md">
        {/* Testnet disclaimer */}
        <div
          className="mb-4 px-4 py-3 rounded-xl text-xs leading-relaxed"
          style={{ background: 'var(--warning-dim)', border: '1px solid rgba(184,134,11,0.2)', color: 'var(--color-warning)' }}
        >
          Since Arc is still in Testnet, this entire flow is simulated. Unfortunately, your bank account won&apos;t actually be credited. See you on Mainnet 😉
        </div>
        <StepBar current={step} />
        <div className="rounded-2xl p-6 overflow-hidden" style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}>
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div key={step} custom={direction} variants={slide} initial="enter" animate="center" exit="exit" transition={SPRING}>
              {step === 0 && (
                <AmountStep amount={amount} setAmount={setAmount} balance={balance} rate={rate} onNext={() => go(1)} />
              )}
              {step === 1 && (
                <BankStep banks={banks} loading={banksLoading} selected={bankId} setSelected={setBankId} onNext={() => go(2)} onBack={() => go(0)} />
              )}
              {step === 2 && (
                <ConfirmStep amount={amount} selectedBank={selectedBank} rate={rate} onConfirm={handleConfirm} onBack={() => go(1)} confirming={confirming} error={confirmError} />
              )}
              {step === 3 && (
                <DoneStep amount={amount} bankName={selectedBank?.bank_name ?? ''} ngnAmount={ngnAmount} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
