'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { useRate } from '@/lib/useRate'
import { motion, AnimatePresence } from 'framer-motion'
import { Copy, Check, ExternalLink, ArrowDownUp, X, RefreshCw, Send, Bookmark, Trash2, ChevronDown, Search, Mail, Wallet, Layers, Clock, Fingerprint } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { formatUSDC, formatNGN, usdcToNgn, truncateAddress } from '@/lib/utils'
import Link from 'next/link'
import { useWallets, usePrivy } from '@privy-io/react-auth'
import { fetchArcUsdcBalance } from '@/lib/balance'
import { cacheGet, cacheSet, cacheDel, cacheClearByPrefix } from '@/lib/cache'
import { createWalletClient, custom, parseEther, parseUnits, encodeFunctionData, erc20Abi, isAddress, createPublicClient, http } from 'viem'
import { arcTestnet } from '@/providers/Providers'
import { PasskeyVerifyModal } from '@/components/features/PasskeyVerifyModal'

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
      style={{ background: 'var(--overlay-backdrop)' }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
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

        <div className="rounded-xl p-4 mb-4" style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
          <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-2">Your Arc wallet address</p>
          <p className="font-mono text-xs text-text-1 break-all leading-relaxed mb-3">{address}</p>
          <button
            onClick={copy}
            className="flex items-center gap-2 text-xs font-medium transition-colors"
            style={{ color: copied ? 'var(--color-accent)' : 'var(--color-text-3)' }}
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? 'Copied!' : 'Copy address'}
          </button>
        </div>

        <div className="rounded-xl p-4 mb-5 space-y-2" style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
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
          style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-border)', color: 'var(--color-accent)' }}
        >
          <ExternalLink size={14} />
          Get testnet USDC from faucet
        </a>
      </motion.div>
    </motion.div>
  )
}

interface Beneficiary { id: string; name: string; address: string; email: string }

function BeneficiaryDropdown({
  beneficiaries, selectedId, onSelect, onDelete,
}: {
  beneficiaries: Beneficiary[]
  selectedId: string | null
  onSelect: (b: Beneficiary) => void
  onDelete: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
        setPendingDelete(null)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const filtered = beneficiaries.filter(b =>
    b.name.toLowerCase().includes(search.toLowerCase()) ||
    b.address.toLowerCase().includes(search.toLowerCase()) ||
    b.email.toLowerCase().includes(search.toLowerCase())
  )
  const selected = beneficiaries.find(b => b.id === selectedId)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => { setOpen(o => !o); setPendingDelete(null) }}
        className="w-full flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-sm text-left transition-colors"
        style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)' }}
      >
        <span className={selected ? 'text-text-1 font-medium' : 'text-text-3'}>
          {selected ? selected.name : 'Choose a saved contact…'}
        </span>
        <ChevronDown size={14} className="text-text-3 flex-shrink-0" style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.15s' }} />
      </button>

      {open && (
        <div
          className="absolute z-20 w-full mt-1 rounded-xl overflow-hidden shadow-2xl"
          style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)' }}
        >
          <div className="p-2" style={{ borderBottom: '1px solid var(--border-subtle)' }}>
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: 'var(--color-surface)' }}>
              <Search size={12} className="text-text-3 flex-shrink-0" />
              <input
                autoFocus
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search..."
                className="flex-1 bg-transparent text-sm text-text-1 outline-none placeholder:text-text-3"
              />
            </div>
          </div>

          <div className="max-h-44 overflow-y-auto">
            {filtered.length === 0 && (
              <p className="text-text-3 text-xs px-4 py-3">{search ? 'No matches' : 'No saved contacts'}</p>
            )}
            {filtered.map(b => (
              <div key={b.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                {pendingDelete === b.id ? (
                  <div className="flex items-center justify-between px-4 py-3">
                    <p className="text-text-2 text-sm">Delete <span className="font-medium">{b.name}</span>?</p>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPendingDelete(null)}
                        className="text-text-3 text-xs hover:text-text-2 transition-colors"
                      >Cancel</button>
                      <button
                        type="button"
                        onClick={() => { onDelete(b.id); setPendingDelete(null); if (selectedId === b.id) {} }}
                        className="text-red-400 text-xs font-semibold hover:text-red-300 transition-colors"
                      >Delete</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center hover:bg-white/[0.03] transition-colors">
                    <button
                      type="button"
                      className="flex-1 text-left px-4 py-3"
                      onClick={() => { onSelect(b); setOpen(false); setSearch('') }}
                    >
                      <p className="text-text-1 text-sm">{b.name}</p>
                      <p className="text-text-3 text-xs font-mono truncate">
                        {b.email || truncateAddress(b.address, 8)}
                      </p>
                    </button>
                    <button
                      type="button"
                      className="px-4 py-3 text-text-3 hover:text-red-400 transition-colors"
                      onClick={() => setPendingDelete(b.id)}
                    ><Trash2 size={12} /></button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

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
  type Step = 'type' | 'form' | 'confirm' | 'sending' | 'done' | 'error'
  const [step, setStep] = useState<Step>('type')
  const [sendType, setSendType] = useState<'address' | 'email' | null>(null)

  // Recipient: toInput is the address or email; resolvedAddr is the on-chain address for email sends
  const [toInput, setToInput] = useState('')
  const [resolvedAddr, setResolvedAddr] = useState('')
  const [selectedBenefId, setSelectedBenefId] = useState<string | null>(null)
  const [resolveErr, setResolveErr] = useState('')
  const [resolving, setResolving] = useState(false)

  const [amount, setAmount] = useState('')
  const [txHash, setTxHash] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])
  const [saveName, setSaveName] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const [skippedSave, setSkippedSave] = useState(false)

  const [requirePasskeyTx, setRequirePasskeyTx] = useState(false)
  const [showPasskeyVerify, setShowPasskeyVerify] = useState(false)

  useEffect(() => {
    if (!userId) return
    fetch(`/api/passkeys/settings?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.json() : {})
      .then(d => setRequirePasskeyTx(d.require_passkey_tx ?? false))
      .catch(() => {})
  }, [userId])

  useEffect(() => {
    if (!userId) return
    fetch(`/api/beneficiaries?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => setBeneficiaries(Array.isArray(data) ? data : []))
      .catch(() => {})
  }, [userId])

  // Beneficiaries filtered to the current send type
  const filteredBenef = beneficiaries.filter(b =>
    sendType === 'email' ? b.email !== '' : b.address !== ''
  )

  const parsedAmount = parseFloat(amount) || 0
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const recipientValid = sendType === 'email'
    ? emailRegex.test(toInput)
    : isAddress(toInput)
  const amountValid = parsedAmount > 0 && parsedAmount <= balance
  const canReview = recipientValid && amountValid

  const alreadySaved = sendType === 'email'
    ? beneficiaries.some(b => b.email.toLowerCase() === toInput.toLowerCase())
    : beneficiaries.some(b => b.address.toLowerCase() === toInput.toLowerCase())

  const removeBeneficiary = async (id: string) => {
    setBeneficiaries(prev => prev.filter(b => b.id !== id))
    if (selectedBenefId === id) { setSelectedBenefId(null); setToInput(''); setResolvedAddr('') }
    await fetch('/api/beneficiaries', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, beneficiaryId: id }),
    }).catch(() => {})
  }

  const handleReview = async () => {
    if (sendType === 'email' && !resolvedAddr) {
      setResolving(true)
      setResolveErr('')
      try {
        const res = await fetch(`/api/users/by-email?email=${encodeURIComponent(toInput)}`)
        if (!res.ok) { setResolveErr('No SendAM account found for this email.'); return }
        const data = await res.json()
        if (!data.walletAddress) { setResolveErr('No SendAM account found for this email.'); return }
        setResolvedAddr(data.walletAddress)
        setStep('confirm')
      } catch { setResolveErr('Failed to resolve email. Try again.') }
      finally { setResolving(false) }
    } else {
      setStep('confirm')
    }
  }

  const handleSend = async () => {
    setStep('sending')
    const onChainTo = (sendType === 'email' ? resolvedAddr : toInput) as `0x${string}`
    try {
      const provider = await (embeddedWallet as any).getEthereumProvider()
      const walletClient = createWalletClient({
        account: walletAddress as `0x${string}`,
        chain: arcTestnet,
        transport: custom(provider),
      })
      const hash = await walletClient.sendTransaction({ to: onChainTo, value: parseEther(amount) })
      setTxHash(hash)
      await fetch('/api/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId, usdcAmount: parsedAmount, txHash: hash,
          txType: 'send', toAddress: toInput, // store email or address as-is
        }),
      }).catch(() => {})
      setStep('done')
      onSent()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      setErrorMsg(msg.toLowerCase().includes('reject') || msg.toLowerCase().includes('denied')
        ? 'Transaction rejected.'
        : 'Transaction failed. Check your balance and try again.')
      setStep('error')
    }
  }

  const saveBeneficiary = async () => {
    if (!saveName.trim()) return
    setIsSaving(true)
    try {
      const payload = sendType === 'email'
        ? { userId, name: saveName.trim(), email: toInput, address: resolvedAddr }
        : { userId, name: saveName.trim(), address: toInput, email: '' }
      const res = await fetch('/api/beneficiaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (res.ok) {
        const { id } = await res.json()
        setBeneficiaries(prev => [{ id, name: saveName.trim(), address: payload.address ?? '', email: payload.email ?? '' }, ...prev])
        setJustSaved(true)
      }
    } catch {}
    setIsSaving(false)
  }

  const goBack = () => {
    if (step === 'form') { setStep('type'); setSendType(null); setToInput(''); setAmount(''); setResolvedAddr(''); setResolveErr(''); setSelectedBenefId(null) }
    else if (step === 'confirm') setStep('form')
    else if (step === 'error') setStep('form')
  }

  const recipientLabel = sendType === 'email' ? toInput : truncateAddress(toInput, 10)

  return (
    <>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:px-4 pb-16 sm:pb-0"
      style={{ background: 'var(--overlay-backdrop)' }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-6 overflow-y-auto max-h-[80vh] sm:max-h-[90vh]"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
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

        {/* Step: Type selection */}
        {step === 'type' && (
          <div className="flex flex-col gap-3">
            <p className="text-text-3 text-sm mb-1">How would you like to send?</p>
            <button
              type="button"
              onClick={() => { setSendType('address'); setStep('form') }}
              className="flex items-center gap-4 p-4 rounded-xl text-left hover:bg-white/[0.03] transition-colors"
              style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)' }}
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'var(--border-subtle)' }}>
                <Wallet size={18} className="text-text-2" />
              </div>
              <div>
                <p className="text-text-1 text-sm font-medium">Wallet address</p>
                <p className="text-text-3 text-xs mt-0.5">Send to any EVM wallet address</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => { setSendType('email'); setStep('form') }}
              className="flex items-center gap-4 p-4 rounded-xl text-left hover:bg-white/[0.03] transition-colors"
              style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)' }}
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: 'var(--accent-dim)' }}>
                <Mail size={18} style={{ color: 'var(--color-accent-2)' }} />
              </div>
              <div>
                <p className="text-text-1 text-sm font-medium">Email address</p>
                <p className="text-text-3 text-xs mt-0.5">Send to another SendAM user by email</p>
              </div>
            </button>
            <Button variant="secondary" size="md" className="w-full mt-1" onClick={onClose}>Cancel</Button>
          </div>
        )}

        {/* Step: Form */}
        {step === 'form' && (
          <>
            {/* Beneficiary dropdown — only shown if there are matching saved contacts */}
            {filteredBenef.length > 0 && (
              <div className="mb-4">
                <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase block mb-2">
                  Saved {sendType === 'email' ? 'contacts' : 'addresses'}
                </label>
                <BeneficiaryDropdown
                  beneficiaries={filteredBenef}
                  selectedId={selectedBenefId}
                  onSelect={b => {
                    setSelectedBenefId(b.id)
                    if (sendType === 'email') { setToInput(b.email); setResolvedAddr(b.address) }
                    else { setToInput(b.address) }
                    setResolveErr('')
                  }}
                  onDelete={removeBeneficiary}
                />
                <div className="flex items-center gap-3 my-4">
                  <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
                  <span className="text-text-3 text-[10px] font-mono uppercase tracking-wider">or enter new</span>
                  <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
                </div>
              </div>
            )}

            {/* Recipient input */}
            <div className="mb-4">
              <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase block mb-2">
                {sendType === 'email' ? 'Recipient email' : 'Recipient address'}
              </label>
              <input
                className="w-full rounded-xl px-4 py-3 text-sm text-text-1 outline-none transition-colors"
                style={{
                  background: 'var(--color-elevated)',
                  border: `1px solid ${toInput && !recipientValid ? 'rgba(192,57,43,0.5)' : 'var(--border-default)'}`,
                  fontFamily: sendType === 'address' ? 'var(--font-mono, monospace)' : undefined,
                }}
                placeholder={sendType === 'email' ? 'user@example.com' : '0x…'}
                value={toInput}
                onChange={e => { setToInput(e.target.value.trim()); setSelectedBenefId(null); setResolvedAddr(''); setResolveErr('') }}
              />
              {toInput && !recipientValid && (
                <p className="text-red-400 text-xs mt-1.5">
                  {sendType === 'email' ? 'Invalid email address' : 'Invalid EVM address'}
                </p>
              )}
              {resolveErr && <p className="text-red-400 text-xs mt-1.5">{resolveErr}</p>}
            </div>

            {/* Amount */}
            <div className="mb-5">
              <div className="flex items-center justify-between mb-2">
                <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Amount (USDC)</label>
                <button
                  type="button"
                  onClick={() => setAmount(String(Math.floor(balance * 100) / 100))}
                  className="font-mono text-[9px] tracking-widest uppercase transition-colors"
                  style={{ color: 'var(--color-accent)' }}
                >Max: {formatUSDC(balance)}</button>
              </div>
              <input
                type="number" min="0" step="0.01"
                className="w-full rounded-xl px-4 py-3 text-sm font-mono text-text-1 outline-none transition-colors"
                style={{
                  background: 'var(--color-elevated)',
                  border: `1px solid ${amount && !amountValid ? 'rgba(192,57,43,0.5)' : 'var(--border-default)'}`,
                }}
                placeholder="0.00"
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
              {amount && !amountValid && (
                <p className="text-red-400 text-xs mt-1.5 font-mono">
                  {parsedAmount <= 0 ? 'Enter an amount' : 'Insufficient balance'}
                </p>
              )}
            </div>

            <div className="flex gap-3">
              <Button variant="secondary" size="md" className="flex-1" onClick={goBack}>Back</Button>
              <Button size="md" className="flex-1" onClick={handleReview} disabled={!canReview || resolving}>
                {resolving ? 'Resolving…' : 'Review'}
              </Button>
            </div>
          </>
        )}

        {/* Step: Confirm */}
        {step === 'confirm' && (
          <>
            <div className="rounded-xl p-4 mb-5 space-y-2"
                 style={{ background: 'var(--color-elevated)', border: '1px solid var(--accent-border)' }}>
              <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-3">Confirm transfer</p>
              <div className="flex justify-between items-start gap-4">
                <span className="text-text-3 text-xs flex-shrink-0">To</span>
                <span className="text-text-2 text-xs font-mono text-right break-all">{recipientLabel}</span>
              </div>
              {sendType === 'email' && (
                <div className="flex justify-between items-start gap-4">
                  <span className="text-text-3 text-xs flex-shrink-0">Wallet</span>
                  <span className="text-text-2 text-xs font-mono">{truncateAddress(resolvedAddr, 8)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-text-3 text-xs">Amount</span>
                <span className="text-text-1 text-xs font-mono font-semibold">{formatUSDC(parsedAmount)} USDC</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-3 text-xs">Remaining balance</span>
                <span className="text-text-2 text-xs font-mono">{formatUSDC(balance - parsedAmount)} USDC</span>
              </div>
            </div>
            <div className="flex gap-3">
              <Button variant="secondary" size="md" className="flex-1" onClick={goBack}>Back</Button>
              <Button size="md" className="flex-1" onClick={() => requirePasskeyTx ? setShowPasskeyVerify(true) : handleSend()}>
                {requirePasskeyTx ? <><Fingerprint size={14} /> Verify & send</> : 'Send now'}
              </Button>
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
              style={{ borderColor: 'var(--accent-border)', borderTopColor: 'var(--color-accent)' }}
            />
            <p className="text-text-2 text-sm">Broadcasting transaction…</p>
          </div>
        )}

        {/* Done */}
        {step === 'done' && (
          <div className="flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-full flex items-center justify-center mb-4"
                 style={{ background: 'var(--accent-dim)' }}>
              <Check size={22} style={{ color: 'var(--color-accent)' }} />
            </div>
            <p className="text-text-1 font-semibold mb-1">Sent successfully</p>
            <p className="text-text-3 text-xs font-mono break-all mb-1">{txHash.slice(0, 18)}…</p>
            <a href={`https://testnet.arcscan.app/tx/${txHash}`} target="_blank" rel="noopener noreferrer"
               className="text-xs font-mono transition-colors flex items-center gap-1 mb-5" style={{ color: 'var(--color-accent)' }}>
              View on ArcScan <ExternalLink size={11} />
            </a>

            {!alreadySaved && !justSaved && !skippedSave && (
              <div className="w-full rounded-xl p-4 mb-4"
                   style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Bookmark size={13} style={{ color: 'var(--color-accent)' }} />
                    <p className="text-text-2 text-xs font-medium">
                      Save {sendType === 'email' ? 'this contact' : 'this address'}?
                    </p>
                  </div>
                  <button
                    onClick={() => setSkippedSave(true)}
                    className="text-text-3 text-xs hover:text-text-2 transition-colors"
                  >Skip</button>
                </div>
                <div className="flex gap-2">
                  <input
                    className="flex-1 rounded-lg px-3 py-2 text-xs text-text-1 outline-none"
                    style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
                    placeholder="Give it a name…"
                    value={saveName}
                    onChange={e => setSaveName(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && saveName.trim() && saveBeneficiary()}
                  />
                  <button onClick={saveBeneficiary} disabled={!saveName.trim() || isSaving}
                    className="px-3 py-2 rounded-lg text-xs font-medium transition-opacity disabled:opacity-40"
                    style={{ background: 'var(--accent-dim)', color: 'var(--color-accent)', border: '1px solid var(--accent-border)' }}>
                    Save
                  </button>
                </div>
              </div>
            )}
            {justSaved && (
              <div className="w-full flex items-center gap-2 justify-center mb-4 text-xs" style={{ color: 'var(--color-accent)' }}>
                <Check size={12} /> Saved as <span className="font-medium">{saveName}</span>
              </div>
            )}
            <Button
              size="md"
              className="w-full"
              onClick={onClose}
              disabled={!alreadySaved && !justSaved && !skippedSave}
            >Done</Button>
          </div>
        )}

        {/* Error */}
        {step === 'error' && (
          <div className="flex flex-col items-center py-6 gap-4 text-center">
            <div className="w-12 h-12 rounded-full flex items-center justify-center"
                 style={{ background: 'var(--danger-dim)' }}>
              <X size={22} style={{ color: 'var(--color-danger)' }} />
            </div>
            <div>
              <p className="text-text-1 font-semibold mb-1">Transfer failed</p>
              <p className="text-text-3 text-xs">{errorMsg}</p>
            </div>
            <div className="flex gap-3 w-full mt-2">
              <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button size="md" className="flex-1" onClick={goBack}>Try again</Button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>

    <AnimatePresence>
      {showPasskeyVerify && (
        <PasskeyVerifyModal
          userId={userId}
          title="Verify to send"
          description="Confirm your identity before sending funds."
          onVerified={() => { setShowPasskeyVerify(false); handleSend() }}
          onCancel={() => setShowPasskeyVerify(false)}
        />
      )}
    </AnimatePresence>
    </>
  )
}

const MULTICALL3_FROM = '0x522fAf9A91c41c443c66765030741e4AaCe147D0' as const
const USDC_ADDRESS    = '0x3600000000000000000000000000000000000000' as const

const multicall3Abi = [{
  type: 'function' as const,
  name: 'aggregate3',
  stateMutability: 'nonpayable' as const,
  inputs: [{ name: 'calls', type: 'tuple[]', components: [
    { name: 'target',       type: 'address' },
    { name: 'allowFailure', type: 'bool' },
    { name: 'callData',     type: 'bytes' },
  ]}],
  outputs: [{ name: 'returnData', type: 'tuple[]', components: [
    { name: 'success',    type: 'bool' },
    { name: 'returnData', type: 'bytes' },
  ]}],
}] as const

interface BatchRecipient { id: string; toInput: string; resolvedAddr: string; amount: string }

function BatchSendModal({
  userId, walletAddress, embeddedWallet, balance, onClose, onSent,
}: {
  userId: string; walletAddress: string; embeddedWallet: unknown
  balance: number; onClose: () => void; onSent: () => void
}) {
  type Step = 'form' | 'confirm' | 'sending' | 'done' | 'error'
  const [step, setStep] = useState<Step>('form')
  const [recipients, setRecipients] = useState<BatchRecipient[]>([
    { id: crypto.randomUUID(), toInput: '', resolvedAddr: '', amount: '' },
  ])
  const [resolving, setResolving] = useState<string | null>(null)
  const [resolveErrors, setResolveErrors] = useState<Record<string, string>>({})
  const [txHash, setTxHash] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [requirePasskeyTx, setRequirePasskeyTx] = useState(false)
  const [showPasskeyVerify, setShowPasskeyVerify] = useState(false)

  useEffect(() => {
    if (!userId) return
    fetch(`/api/passkeys/settings?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.json() : {})
      .then(d => setRequirePasskeyTx(d.require_passkey_tx ?? false))
      .catch(() => {})
  }, [userId])

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  const addRecipient = () => {
    if (recipients.length >= 10) return
    setRecipients(r => [...r, { id: crypto.randomUUID(), toInput: '', resolvedAddr: '', amount: '' }])
  }

  const removeRecipient = (id: string) =>
    setRecipients(r => r.filter(x => x.id !== id))

  const updateRecipient = (id: string, field: keyof BatchRecipient, value: string) =>
    setRecipients(r => r.map(x => x.id === id ? { ...x, [field]: value, ...(field === 'toInput' ? { resolvedAddr: '', } : {}) } : x))

  const totalAmount = recipients.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0)
  const allValid = recipients.every(r => {
    const isEmail = emailRegex.test(r.toInput)
    const isAddr  = isAddress(r.toInput)
    const addrOk  = isEmail ? !resolveErrors[r.id] : isAddr
    return addrOk && parseFloat(r.amount) > 0
  }) && totalAmount <= balance && recipients.length > 0

  const handleReview = async () => {
    const needsResolve = recipients.filter(r => emailRegex.test(r.toInput) && !r.resolvedAddr)
    const errors: Record<string, string> = {}
    for (const r of needsResolve) {
      setResolving(r.id)
      try {
        const res = await fetch(`/api/users/by-email?email=${encodeURIComponent(r.toInput)}`)
        if (!res.ok) throw new Error()
        const data = await res.json()
        if (!data.walletAddress) throw new Error()
        setRecipients(prev => prev.map(x => x.id === r.id ? { ...x, resolvedAddr: data.walletAddress } : x))
      } catch {
        errors[r.id] = 'No SendAM account for this email'
      }
    }
    setResolveErrors(errors)
    setResolving(null)
    if (Object.keys(errors).length === 0) setStep('confirm')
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
      const publicClient = createPublicClient({ chain: arcTestnet, transport: http('https://rpc.testnet.arc.network') })

      const calls = recipients.map(r => {
        const to = (r.resolvedAddr || r.toInput) as `0x${string}`
        const callData = encodeFunctionData({
          abi: erc20Abi,
          functionName: 'transfer',
          args: [to, parseUnits(r.amount, 6)],
        })
        return { target: USDC_ADDRESS, allowFailure: false, callData }
      })

      const { request } = await publicClient.simulateContract({
        account: walletAddress as `0x${string}`,
        address: MULTICALL3_FROM,
        abi: multicall3Abi,
        functionName: 'aggregate3',
        args: [calls],
      })
      const hash = await walletClient.writeContract(request)
      setTxHash(hash)

      // Record each leg as a transaction
      await Promise.all(recipients.map(r =>
        fetch('/api/transactions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId, usdcAmount: parseFloat(r.amount), txHash: hash,
            txType: 'send', toAddress: r.toInput,
          }),
        }).catch(() => {})
      ))

      setStep('done')
      onSent()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : ''
      setErrorMsg(msg.toLowerCase().includes('reject') || msg.toLowerCase().includes('denied')
        ? 'Transaction rejected.'
        : 'Batch failed. Check your balance and try again.')
      setStep('error')
    }
  }

  return (
    <>
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:px-4 pb-16 sm:pb-0"
      style={{ background: 'var(--overlay-backdrop)' }}>
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 overflow-y-auto max-h-[90vh]"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}>

        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Layers size={18} style={{ color: 'var(--color-accent)' }} />
            <h3 className="text-text-1 font-display font-bold text-lg">Batch send</h3>
          </div>
          {step !== 'sending' && (
            <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors"><X size={18} /></button>
          )}
        </div>

        {step === 'form' && (
          <>
            <p className="text-text-3 text-sm mb-4">Send USDC to multiple recipients in one on-chain transaction.</p>
            <div className="space-y-3 mb-4">
              {recipients.map((r, i) => (
                <div key={r.id} className="rounded-xl p-3 space-y-2"
                     style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Recipient {i + 1}</span>
                    {recipients.length > 1 && (
                      <button onClick={() => removeRecipient(r.id)} className="text-text-3 hover:text-danger transition-colors">
                        <Trash2 size={12} />
                      </button>
                    )}
                  </div>
                  <input
                    className="w-full rounded-lg px-3 py-2 text-sm text-text-1 outline-none"
                    style={{ background: 'var(--color-surface)', border: `1px solid ${resolveErrors[r.id] ? 'rgba(192,57,43,0.5)' : 'var(--border-default)'}` }}
                    placeholder="0x… or email@example.com"
                    value={r.toInput}
                    onChange={e => { updateRecipient(r.id, 'toInput', e.target.value.trim()); setResolveErrors(p => ({ ...p, [r.id]: '' })) }}
                  />
                  {resolveErrors[r.id] && <p className="text-red-400 text-xs">{resolveErrors[r.id]}</p>}
                  <input
                    type="number" min="0" step="0.01"
                    className="w-full rounded-lg px-3 py-2 text-sm font-mono text-text-1 outline-none"
                    style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
                    placeholder="Amount (USDC)"
                    value={r.amount}
                    onChange={e => updateRecipient(r.id, 'amount', e.target.value)}
                  />
                </div>
              ))}
            </div>

            {recipients.length < 10 && (
              <button onClick={addRecipient}
                className="w-full py-2.5 rounded-xl text-sm font-medium mb-4 transition-colors"
                style={{ background: 'var(--color-elevated)', border: '1px dashed var(--border-default)', color: 'var(--color-text-3)' }}>
                + Add recipient
              </button>
            )}

            <div className="flex items-center justify-between mb-4 px-1">
              <span className="text-text-3 text-xs">Total</span>
              <span className="text-text-1 text-sm font-mono font-semibold">{formatUSDC(totalAmount)} USDC</span>
            </div>
            {totalAmount > balance && (
              <p className="text-red-400 text-xs mb-3 text-center">Total exceeds your balance of {formatUSDC(balance)} USDC</p>
            )}

            <div className="flex gap-3">
              <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button size="md" className="flex-1" onClick={handleReview} disabled={!allValid || !!resolving}>
                {resolving ? 'Resolving…' : 'Review'}
              </Button>
            </div>
          </>
        )}

        {step === 'confirm' && (
          <>
            <div className="rounded-xl p-4 mb-5 space-y-2"
                 style={{ background: 'var(--color-elevated)', border: '1px solid var(--accent-border)' }}>
              <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-3">Confirm batch</p>
              {recipients.map((r, i) => (
                <div key={r.id} className="flex justify-between items-center py-1"
                     style={{ borderBottom: i < recipients.length - 1 ? '1px solid var(--border-subtle)' : 'none' }}>
                  <span className="text-text-3 text-xs truncate max-w-[55%]">{r.toInput}</span>
                  <span className="text-text-1 text-xs font-mono font-semibold">{formatUSDC(parseFloat(r.amount))} USDC</span>
                </div>
              ))}
              <div className="flex justify-between pt-2 border-t border-[var(--border-subtle)] mt-2">
                <span className="text-text-3 text-xs font-semibold">Total</span>
                <span className="text-text-1 text-xs font-mono font-bold">{formatUSDC(totalAmount)} USDC</span>
              </div>
            </div>
            <p className="text-text-3 text-xs mb-5 text-center">All {recipients.length} transfers execute in a single on-chain transaction.</p>
            <div className="flex gap-3">
              <Button variant="secondary" size="md" className="flex-1" onClick={() => setStep('form')}>Back</Button>
              <Button size="md" className="flex-1" onClick={() => requirePasskeyTx ? setShowPasskeyVerify(true) : handleSend()}>
                {requirePasskeyTx ? <><Fingerprint size={14} /> Verify & send</> : 'Send batch'}
              </Button>
            </div>
          </>
        )}

        {step === 'sending' && (
          <div className="flex flex-col items-center py-8 gap-4">
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              className="w-10 h-10 rounded-full border-2"
              style={{ borderColor: 'var(--accent-border)', borderTopColor: 'var(--color-accent)' }} />
            <p className="text-text-2 text-sm">Broadcasting batch transaction…</p>
          </div>
        )}

        {step === 'done' && (
          <div className="flex flex-col items-center text-center">
            <div className="w-12 h-12 rounded-full flex items-center justify-center mb-4" style={{ background: 'var(--accent-dim)' }}>
              <Check size={22} style={{ color: 'var(--color-accent)' }} />
            </div>
            <p className="text-text-1 font-semibold mb-1">Batch sent</p>
            <p className="text-text-3 text-xs">{recipients.length} transfers in one transaction</p>
            <p className="text-text-3 text-xs font-mono break-all mb-1 mt-2">{txHash.slice(0, 18)}…</p>
            <a href={`https://testnet.arcscan.app/tx/${txHash}`} target="_blank" rel="noopener noreferrer"
               className="text-xs font-mono flex items-center gap-1 mb-5" style={{ color: 'var(--color-accent)' }}>
              View on ArcScan <ExternalLink size={11} />
            </a>
            <Button size="md" className="w-full" onClick={onClose}>Done</Button>
          </div>
        )}

        {step === 'error' && (
          <div className="flex flex-col items-center py-6 gap-4 text-center">
            <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'var(--danger-dim)' }}>
              <X size={22} style={{ color: 'var(--color-danger)' }} />
            </div>
            <div>
              <p className="text-text-1 font-semibold mb-1">Batch failed</p>
              <p className="text-text-3 text-xs">{errorMsg}</p>
            </div>
            <div className="flex gap-3 w-full">
              <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button size="md" className="flex-1" onClick={() => setStep('form')}>Try again</Button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>

    <AnimatePresence>
      {showPasskeyVerify && (
        <PasskeyVerifyModal
          userId={userId}
          title="Verify to send batch"
          description="Confirm your identity before sending this batch."
          onVerified={() => { setShowPasskeyVerify(false); handleSend() }}
          onCancel={() => setShowPasskeyVerify(false)}
        />
      )}
    </AnimatePresence>
    </>
  )
}

function ScheduleModal({
  userId, walletAddress, embeddedWallet, balance, onClose,
}: {
  userId: string; walletAddress: string; embeddedWallet: unknown; balance: number; onClose: () => void
}) {
  type Step = 'form' | 'signing' | 'saved' | 'error'
  const [step, setStep] = useState<Step>('form')
  const [toInput, setToInput] = useState('')
  const [amount, setAmount] = useState('')
  const [scheduledFor, setScheduledFor] = useState('')
  const [saving, setSaving] = useState(false)
  const [resolving, setResolving] = useState(false)
  const [resolveErr, setResolveErr] = useState('')
  const [resolvedAddr, setResolvedAddr] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  const isEmail = emailRegex.test(toInput)
  const isAddr  = isAddress(toInput)
  const recipientValid = isEmail || isAddr
  const parsedAmount = parseFloat(amount) || 0
  const amountValid = parsedAmount > 0 && parsedAmount <= balance
  const dateValid = !!scheduledFor && new Date(scheduledFor) > new Date()
  const canSave = recipientValid && amountValid && dateValid

  const handleSave = async () => {
    if (!canSave) return
    setSaving(true)
    setResolveErr('')

    let toAddress = isAddr ? toInput : resolvedAddr
    if (isEmail && !toAddress) {
      setResolving(true)
      try {
        const res = await fetch(`/api/users/by-email?email=${encodeURIComponent(toInput)}`)
        if (!res.ok) throw new Error()
        const data = await res.json()
        if (!data.walletAddress) throw new Error()
        toAddress = data.walletAddress
        setResolvedAddr(data.walletAddress)
      } catch {
        setResolveErr('No SendAM account found for this email.')
        setSaving(false)
        setResolving(false)
        return
      }
      setResolving(false)
    }

    let transferId: string | null = null
    try {
      const res = await fetch('/api/scheduled-transfers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId, toInput, toAddress, amount: parsedAmount,
          sendType: isEmail ? 'email' : 'address',
          scheduledFor: new Date(scheduledFor).toISOString(),
          fromAddress: walletAddress,
        }),
      })
      if (!res.ok) throw new Error()
      const data = await res.json()
      transferId = data.id
    } catch {
      setErrorMsg('Could not schedule the transfer. Please try again.')
      setStep('error')
      setSaving(false)
      return
    }

    // Sign the transaction so the cron job can broadcast it automatically
    setStep('signing')
    setSaving(false)
    try {
      const provider = await (embeddedWallet as any).getEthereumProvider()
      const walletClient = createWalletClient({
        account: walletAddress as `0x${string}`,
        chain: arcTestnet,
        transport: custom(provider),
      })
      const prepared = await walletClient.prepareTransactionRequest({
        to: toAddress as `0x${string}`,
        value: parseEther(String(parsedAmount)),
      })
      const signedTx = await walletClient.signTransaction(prepared)
      await fetch('/api/scheduled-transfers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transferId, signedTx }),
      })
      setStep('saved')
    } catch (err: unknown) {
      // Cancel the created transfer since we can't sign it
      await fetch('/api/scheduled-transfers', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, transferId }),
      }).catch(() => {})
      const msg = err instanceof Error ? err.message : ''
      setErrorMsg(msg.toLowerCase().includes('reject') || msg.toLowerCase().includes('denied')
        ? 'Signature rejected. The transfer has been cancelled.'
        : 'Could not sign the transaction. Please try again.')
      setStep('error')
    }
  }

  const minDateTime = new Date(Date.now() + 60_000).toISOString().slice(0, 16)

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:px-4 pb-16 sm:pb-0"
      style={{ background: 'var(--overlay-backdrop)' }}>
      <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 24 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-2xl p-6"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}>

        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Clock size={18} style={{ color: 'var(--color-accent)' }} />
            <h3 className="text-text-1 font-display font-bold text-lg">Schedule transfer</h3>
          </div>
          <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors"><X size={18} /></button>
        </div>

        {step === 'signing' && (
          <div className="flex flex-col items-center py-8 gap-4">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
              className="w-10 h-10 rounded-full border-2"
              style={{ borderColor: 'var(--accent-border)', borderTopColor: 'var(--color-accent)' }}
            />
            <p className="text-text-2 text-sm">Signing transfer…</p>
            <p className="text-text-3 text-xs text-center">Approve the signature request in your wallet. No funds will move until the scheduled time.</p>
          </div>
        )}

        {step === 'form' && (
          <div className="space-y-4">
            <p className="text-text-3 text-sm">Set a time and the transfer will be sent automatically. You'll sign now — no action needed later.</p>

            <div>
              <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase block mb-2">Recipient</label>
              <input
                className="w-full rounded-xl px-4 py-3 text-sm text-text-1 outline-none transition-colors"
                style={{ background: 'var(--color-elevated)', border: `1px solid ${toInput && !recipientValid ? 'rgba(192,57,43,0.5)' : 'var(--border-default)'}` }}
                placeholder="0x… or email@example.com"
                value={toInput}
                onChange={e => { setToInput(e.target.value.trim()); setResolvedAddr(''); setResolveErr('') }}
              />
              {resolveErr && <p className="text-red-400 text-xs mt-1">{resolveErr}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase">Amount (USDC)</label>
                <button type="button" onClick={() => setAmount(String(Math.floor(balance * 100) / 100))}
                  className="font-mono text-[9px] tracking-widest uppercase" style={{ color: 'var(--color-accent)' }}>
                  Max: {formatUSDC(balance)}
                </button>
              </div>
              <input
                type="number" min="0" step="0.01"
                className="w-full rounded-xl px-4 py-3 text-sm font-mono text-text-1 outline-none"
                style={{ background: 'var(--color-elevated)', border: `1px solid ${amount && !amountValid ? 'rgba(192,57,43,0.5)' : 'var(--border-default)'}` }}
                placeholder="0.00"
                value={amount}
                onChange={e => setAmount(e.target.value)}
              />
            </div>

            <div>
              <label className="font-mono text-[9px] tracking-widest text-text-3 uppercase block mb-2">Send at</label>
              <input
                type="datetime-local"
                min={minDateTime}
                className="w-full rounded-xl px-4 py-3 text-sm text-text-1 outline-none"
                style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)', colorScheme: 'dark' }}
                value={scheduledFor}
                onChange={e => setScheduledFor(e.target.value)}
              />
            </div>

            <div className="flex gap-3 pt-1">
              <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button size="md" className="flex-1" onClick={handleSave} disabled={!canSave || saving || resolving}>
                {saving || resolving ? <><span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" /> Saving…</> : 'Schedule'}
              </Button>
            </div>
          </div>
        )}

        {step === 'saved' && (
          <div className="flex flex-col items-center text-center py-4 gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'var(--accent-dim)' }}>
              <Check size={22} style={{ color: 'var(--color-accent)' }} />
            </div>
            <p className="text-text-1 font-semibold">Transfer scheduled</p>
            <p className="text-text-3 text-sm">Your USDC will be sent automatically when the time arrives. No action needed.</p>
            <Button size="md" className="w-full mt-2" onClick={onClose}>Done</Button>
          </div>
        )}

        {step === 'error' && (
          <div className="flex flex-col items-center text-center py-4 gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ background: 'var(--danger-dim)' }}>
              <X size={22} style={{ color: 'var(--color-danger)' }} />
            </div>
            <p className="text-text-1 font-semibold">Could not schedule</p>
            <p className="text-text-3 text-sm">{errorMsg || 'Something went wrong. Please try again.'}</p>
            <div className="flex gap-3 w-full">
              <Button variant="secondary" size="md" className="flex-1" onClick={onClose}>Cancel</Button>
              <Button size="md" className="flex-1" onClick={() => { setErrorMsg(''); setStep('form') }}>Try again</Button>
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
  const [showBatch, setShowBatch] = useState(false)
  const [showSchedule, setShowSchedule] = useState(false)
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
          background: 'var(--color-surface)',
          border: '1px solid var(--border-default)',
        }}
      >
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage: 'linear-gradient(var(--border-subtle) 1px, transparent 1px), linear-gradient(90deg, var(--border-subtle) 1px, transparent 1px)',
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
                style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-dim)' }}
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
              ? <Check size={12} style={{ color: 'var(--color-accent)' }} />
              : <Copy size={12} className="text-text-3 group-hover:text-text-2 transition-colors" />
            }
          </button>

          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Link href="/sell" className="flex-1">
                <Button fullWidth size="md">
                  <ArrowDownUp size={15} /> Get Naira
                </Button>
              </Link>
              <Button variant="secondary" size="md" onClick={() => setShowFund(true)}>
                Fund
              </Button>
              <a
                href={walletAddress ? `${ARC_EXPLORER}/${walletAddress}` : undefined}
                target="_blank" rel="noopener noreferrer"
                className={!walletAddress ? 'pointer-events-none opacity-40' : ''}
              >
                <Button variant="secondary" size="md" className="px-3" disabled={!walletAddress}>
                  <ExternalLink size={15} />
                </Button>
              </a>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="md" className="flex-1"
                onClick={() => setShowSend(true)}
                disabled={!walletAddress || balance <= 0}>
                <Send size={14} /> Send
              </Button>
              <Button variant="secondary" size="md" className="flex-1"
                onClick={() => setShowBatch(true)}
                disabled={!walletAddress || balance <= 0}>
                <Layers size={14} /> Batch
              </Button>
              <Button variant="secondary" size="md" className="flex-1"
                onClick={() => setShowSchedule(true)}
                disabled={!walletAddress || balance <= 0}>
                <Clock size={14} /> Schedule
              </Button>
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
        {showBatch && (
          <BatchSendModal
            userId={userId}
            walletAddress={walletAddress}
            embeddedWallet={embeddedWallet}
            balance={balance}
            onClose={() => setShowBatch(false)}
            onSent={() => {
              cacheDel(`balance:${walletAddress}`)
              cacheClearByPrefix(`txns:${userId}`)
              loadBalance(true)
              onActivityUpdate?.()
            }}
          />
        )}
        {showSchedule && (
          <ScheduleModal
            userId={userId}
            walletAddress={walletAddress}
            embeddedWallet={embeddedWallet}
            balance={balance}
            onClose={() => setShowSchedule(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
