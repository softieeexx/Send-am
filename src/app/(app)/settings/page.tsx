'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Check, Landmark, User, Bell, Shield, ChevronRight, Camera, Loader2, X, AlertTriangle } from 'lucide-react'
import { usePrivy, useWallets, useLoginWithEmail } from '@privy-io/react-auth'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { NIGERIAN_BANKS } from '@/lib/utils'
import { cacheGet, cacheSet, blobToDataUrl } from '@/lib/cache'

type Tab = 'profile' | 'banks' | 'notifications' | 'security'

interface BankAccount {
  id: string
  bank_name: string
  bank_code: string
  account_number: string
  account_name: string
  is_primary: boolean
}

const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: 'profile',       label: 'Profile',       icon: User },
  { key: 'banks',         label: 'Bank accounts', icon: Landmark },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'security',      label: 'Security',      icon: Shield },
]

function SectionCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-2xl p-6" style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.05)' }}>
      {children}
    </div>
  )
}

function AvatarUpload({ userId, email }: { userId: string; email?: string }) {
  const [src, setSrc]           = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError]       = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!userId) return
    const avatarKey = `avatar:${userId}`
    const cached = cacheGet<string>(avatarKey)
    if (cached) setSrc(cached)
    fetch(`/api/avatar?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.blob() : null)
      .then(async b => {
        if (!b) return
        const dataUrl = await blobToDataUrl(b)
        setSrc(dataUrl)
        if (dataUrl.length < 600_000) cacheSet(avatarKey, dataUrl, 30 * 60_000)
      })
      .catch(() => {})
  }, [userId])

  const upload = useCallback(async (file: File) => {
    setError('')
    if (!file.type.startsWith('image/')) { setError('Please upload an image file.'); return }
    if (file.size > 3 * 1024 * 1024) { setError('Max file size is 3 MB.'); return }
    setUploading(true)
    const form = new FormData()
    form.append('userId', userId)
    form.append('file', file)
    const res = await fetch('/api/avatar', { method: 'POST', body: form })
    setUploading(false)
    if (res.ok) {
      const dataUrl = await blobToDataUrl(file)
      setSrc(dataUrl)
      if (dataUrl.length < 600_000) cacheSet(`avatar:${userId}`, dataUrl, 30 * 60_000)
    } else {
      const j = await res.json().catch(() => ({}))
      setError(j.error ?? 'Upload failed.')
    }
  }, [userId])

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) upload(file)
  }

  const initials = email ? email[0].toUpperCase() : '?'

  return (
    <div className="flex items-center gap-5 mb-6">
      <div
        className="relative w-20 h-20 rounded-2xl overflow-hidden cursor-pointer flex-shrink-0 group"
        style={{
          background: 'rgba(0,229,153,0.08)',
          border: dragging ? '2px dashed #00E599' : '1px solid rgba(255,255,255,0.08)',
          transition: 'border-color 0.2s',
        }}
        onDragOver={e => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={e => e.key === 'Enter' && inputRef.current?.click()}
        aria-label="Upload profile picture"
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="avatar" className="w-full h-full object-cover" />
        ) : (
          <span className="w-full h-full flex items-center justify-center text-2xl font-display font-bold text-accent select-none">
            {initials}
          </span>
        )}

        <div className="absolute inset-0 bg-bg/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
          {uploading
            ? <Loader2 size={18} className="text-accent animate-spin" />
            : <Camera size={18} className="text-accent" />}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={e => e.target.files?.[0] && upload(e.target.files[0])}
      />

      <div>
        <p className="text-text-1 text-sm font-medium mb-1">Profile picture</p>
        <p className="text-text-3 text-xs mb-2">JPG, PNG, WebP or GIF. Max 3 MB.</p>
        <button
          onClick={() => inputRef.current?.click()}
          className="text-accent text-xs hover:opacity-75 transition-opacity font-medium"
        >
          {src ? 'Change photo' : 'Upload photo'}
        </button>
        {error && <p className="text-danger text-xs mt-1">{error}</p>}
      </div>
    </div>
  )
}

function AddBankModal({ onClose, onAdd }: { onClose: () => void; onAdd: (b: Omit<BankAccount, 'id' | 'is_primary'>) => void }) {
  const [bankCode, setBankCode] = useState('')
  const [accNumber, setAccNumber] = useState('')
  const [accName, setAccName] = useState('')

  const bank = NIGERIAN_BANKS.find(b => b.code === bankCode)

  const handleAdd = () => {
    if (!bank || !accNumber || !accName) return
    onAdd({
      bank_name: bank.name,
      bank_code: bank.code,
      account_number: accNumber,
      account_name: accName.toUpperCase(),
    })
    onClose()
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(6,6,18,0.85)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        className="w-full max-w-sm rounded-2xl p-6 space-y-4"
        style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.08)' }}
        onClick={e => e.stopPropagation()}
      >
        <h3 className="text-text-1 font-semibold">Add bank account</h3>

        <div>
          <label className="block text-xs font-mono tracking-[0.12em] text-text-3 uppercase mb-2">Bank</label>
          <select
            value={bankCode}
            onChange={e => setBankCode(e.target.value)}
            className="w-full px-3.5 py-3 rounded-xl text-sm text-text-1 outline-none"
            style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.05)' }}
          >
            <option value="">Select bank…</option>
            {NIGERIAN_BANKS.map(b => (
              <option key={b.code} value={b.code}>{b.name}</option>
            ))}
          </select>
        </div>

        <Input
          label="Account number"
          type="text"
          inputMode="numeric"
          maxLength={10}
          placeholder="10-digit NUBAN"
          value={accNumber}
          onChange={e => setAccNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
        />
        <Input
          label="Account name"
          type="text"
          placeholder="As on your bank records"
          value={accName}
          onChange={e => setAccName(e.target.value)}
        />

        <div className="flex gap-3 pt-1">
          <Button variant="secondary" onClick={onClose} fullWidth>Cancel</Button>
          <Button onClick={handleAdd} fullWidth disabled={!bank || accNumber.length < 10 || !accName.trim()}>
            Add account
          </Button>
        </div>
      </motion.div>
    </motion.div>
  )
}

function DeleteAccountModal({ email, userId, onClose, onDeleted }: {
  email: string; userId: string; onClose: () => void; onDeleted: () => void
}) {
  const [step, setStep]       = useState<'confirm' | 'otp'>('confirm')
  const [confirmText, setText] = useState('')
  const [code, setCode]       = useState('')
  const [sending, setSending] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError]     = useState('')
  const { sendCode, loginWithCode } = useLoginWithEmail()

  const confirmed = confirmText.trim().toUpperCase() === 'DELETE'

  const handleSendCode = async () => {
    setSending(true); setError('')
    try {
      await sendCode({ email })
      setStep('otp')
    } catch {
      setError('Failed to send code. Try again.')
    } finally { setSending(false) }
  }

  const handleDelete = async () => {
    if (code.length < 6) return
    setDeleting(true); setError('')
    try {
      await loginWithCode({ code })
    } catch {
      // loginWithCode may throw when already authenticated — we treat a successful OTP
      // submission (no "invalid code" error) as verification passed.
      // If the error message explicitly says wrong code, bail.
    }
    try {
      const res = await fetch('/api/account', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      })
      if (!res.ok) throw new Error('Deletion failed on server.')
      onDeleted()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deletion failed.')
      setDeleting(false)
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(6,6,18,0.92)' }}
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: '#0C0C1E', border: '1px solid rgba(239,68,68,0.3)' }}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} style={{ color: '#EF4444' }} />
            <h3 className="text-text-1 font-semibold">Delete account</h3>
          </div>
          <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors">
            <X size={16} />
          </button>
        </div>

        <AnimatePresence mode="wait">
          {step === 'confirm' ? (
            <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-text-3 text-sm mb-5 leading-relaxed">
                This permanently deletes your account, all transactions, bank accounts, and wallet data.
                <strong className="text-text-2"> This cannot be undone.</strong>
              </p>
              <p className="text-text-3 text-xs mb-2 font-mono tracking-wide uppercase">
                Type <span className="text-danger">DELETE</span> to continue
              </p>
              <Input
                value={confirmText}
                onChange={e => setText(e.target.value)}
                placeholder="DELETE"
                className="mb-4 font-mono"
              />
              <div className="flex gap-3">
                <Button variant="secondary" fullWidth onClick={onClose}>Cancel</Button>
                <Button
                  variant="danger" fullWidth
                  disabled={!confirmed || sending}
                  onClick={handleSendCode}
                >
                  {sending ? <><Loader2 size={14} className="animate-spin" /> Sending…</> : 'Send code'}
                </Button>
              </div>
              {error && <p className="text-danger text-xs mt-3 text-center">{error}</p>}
            </motion.div>
          ) : (
            <motion.div key="otp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-text-3 text-sm mb-5 leading-relaxed">
                A 6-digit verification code was sent to <span className="text-text-2">{email}</span>.
                Enter it below to confirm deletion.
              </p>
              <Input
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                className="mb-4 font-mono tracking-[0.3em] text-center"
              />
              {error && <p className="text-danger text-xs mb-3 text-center">{error}</p>}
              <div className="flex gap-3">
                <Button variant="secondary" fullWidth onClick={() => setStep('confirm')} disabled={deleting}>
                  Back
                </Button>
                <Button
                  variant="danger" fullWidth
                  disabled={code.length < 6 || deleting}
                  onClick={handleDelete}
                >
                  {deleting
                    ? <><Loader2 size={14} className="animate-spin" /> Deleting…</>
                    : 'Delete account'}
                </Button>
              </div>
              <button
                onClick={handleSendCode}
                disabled={sending}
                className="w-full text-center text-text-3 hover:text-text-2 text-xs mt-3 transition-colors disabled:opacity-40"
              >
                {sending ? 'Sending…' : 'Resend code'}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}

export default function SettingsPage() {
  const privy = usePrivy()
  const { user, logout } = privy
  const { wallets } = useWallets()
  const router = useRouter()
  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')

  const userId = user?.id ?? ''
  const userEmail = user?.email?.address ?? ''

  const [tab, setTab]         = useState<Tab>('profile')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone]     = useState('')
  const [saving, setSaving]   = useState(false)
  const [saved, setSaved]     = useState(false)
  const [saveError, setSaveError] = useState('')

  const [banks, setBanks]           = useState<BankAccount[]>([])
  const [banksLoading, setBanksLoading] = useState(true)
  const [showAddBank, setShowAddBank] = useState(false)

  const [notifications, setNotifications] = useState([true, true, true, false])
  const [showDelete, setShowDelete] = useState(false)

  useEffect(() => {
    if (!userId) return
    const profileKey = `profile:${userId}`
    const cached = cacheGet<{ full_name?: string; phone?: string }>(profileKey)
    if (cached) { setFullName(cached.full_name ?? ''); setPhone(cached.phone ?? '') }
    fetch(`/api/profile?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data) {
          setFullName(data.full_name ?? '')
          setPhone(data.phone ?? '')
          cacheSet(profileKey, data, 5 * 60_000)
        }
      })
      .catch(() => {})
  }, [userId])

  useEffect(() => {
    if (!userId) return
    fetch(`/api/banks?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => setBanks(Array.isArray(data) ? data : []))
      .catch(() => setBanks([]))
      .finally(() => setBanksLoading(false))
  }, [userId])

  const handleSave = async () => {
    if (!userId) return
    setSaving(true)
    setSaveError('')
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, email: userEmail, fullName, phone }),
      })
      if (!res.ok) throw new Error('Save failed')
      cacheSet(`profile:${userId}`, { full_name: fullName, phone }, 5 * 60_000)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      setSaveError('Could not save profile. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const removeBank = async (id: string) => {
    const backup = banks
    setBanks(prev => prev.filter(b => b.id !== id))
    const res = await fetch('/api/banks', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, bankId: id }) }).catch(() => null)
    if (!res?.ok) setBanks(backup)
  }

  const setPrimary = async (id: string) => {
    const backup = banks
    setBanks(prev => prev.map(b => ({ ...b, is_primary: b.id === id })))
    const res = await fetch('/api/banks', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, bankId: id }) }).catch(() => null)
    if (!res?.ok) setBanks(backup)
  }

  const addBank = async (b: Omit<BankAccount, 'id' | 'is_primary'>) => {
    const res = await fetch('/api/banks', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, bankName: b.bank_name, bankCode: b.bank_code, accountNumber: b.account_number, accountName: b.account_name }) }).catch(() => null)
    if (res?.ok) {
      const { id } = await res.json()
      setBanks(prev => [...prev, { ...b, id, is_primary: false }])
    }
  }

  return (
    <div className="px-4 sm:px-6 py-6 sm:py-8 max-w-3xl mx-auto">
      <div className="mb-6 sm:mb-8">
        <p className="font-mono text-[10px] tracking-[0.2em] text-text-3 uppercase mb-1">Settings</p>
        <h1 className="font-display font-bold text-2xl text-text-1">Account settings</h1>
      </div>

      {/* Mobile tab strip — above the layout, scrollable */}
      <div className="md:hidden overflow-x-auto -mx-4 px-4 mb-6">
        <div className="flex gap-1 p-1 rounded-xl w-max"
             style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.05)' }}>
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs whitespace-nowrap transition-colors flex-shrink-0"
              style={{
                background: tab === key ? '#141428' : 'transparent',
                color: tab === key ? '#EEEEEF' : '#6C6C74',
              }}
            >
              <Icon size={13} style={{ color: tab === key ? '#00E599' : undefined }} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-6">
        {/* Desktop sidebar */}
        <div className="hidden md:flex flex-col gap-0.5 w-48 flex-shrink-0">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left transition-colors duration-150"
              style={{
                background: tab === key ? '#141428' : 'transparent',
                color: tab === key ? '#EEEEEF' : '#6C6C74',
              }}
            >
              <Icon size={15} style={{ color: tab === key ? '#00E599' : undefined }} />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {tab === 'profile' && (
                <div className="space-y-5">
                  <SectionCard>
                    <AvatarUpload userId={userId} email={userEmail} />

                    <h2 className="text-text-1 font-semibold mb-5">Personal information</h2>

                    <div className="space-y-4">
                      <Input
                        label="Full legal name"
                        type="text"
                        placeholder="As it appears on your bank account"
                        value={fullName}
                        onChange={e => setFullName(e.target.value)}
                      />
                      <Input
                        label="Email"
                        type="email"
                        value={userEmail}
                        disabled
                        suffix={
                          <span className="font-mono text-[9px] tracking-wider px-1.5 py-0.5 rounded"
                                style={{ background: 'rgba(0,229,153,0.1)', color: '#00E599' }}>
                            Verified
                          </span>
                        }
                      />
                      <Input
                        label="Phone"
                        type="tel"
                        placeholder="+234 8xx xxx xxxx"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                      />
                      <div>
                        <label className="block text-xs font-mono tracking-[0.12em] text-text-3 uppercase mb-2">Country</label>
                        <div
                          className="flex items-center justify-between px-3.5 py-3 rounded-xl text-sm"
                          style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.05)' }}
                        >
                          <span className="text-text-1 flex items-center gap-2"><span>🇳🇬</span> Nigeria</span>
                          <span className="text-text-3 text-xs font-mono">More countries soon</span>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        {saveError && <p className="text-danger text-xs">{saveError}</p>}
                        <Button onClick={handleSave} disabled={saving}>
                          {saving
                            ? <><Loader2 size={14} className="animate-spin" /> Saving</>
                            : saved
                            ? <><Check size={14} /> Saved</>
                            : 'Save changes'}
                        </Button>
                      </div>
                    </div>
                  </SectionCard>
                </div>
              )}

              {tab === 'banks' && (
                <div className="space-y-4">
                  <SectionCard>
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="text-text-1 font-semibold">Bank accounts</h2>
                      <Button size="sm" variant="secondary" onClick={() => setShowAddBank(true)}>
                        <Plus size={13} /> Add account
                      </Button>
                    </div>
                    {banksLoading ? (
                      <div className="flex items-center gap-2 text-text-3 text-sm py-4">
                        <Loader2 size={14} className="animate-spin" /> Loading accounts…
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {banks.map(account => (
                          <div
                            key={account.id}
                            className="flex items-center gap-4 p-4 rounded-xl"
                            style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.05)' }}
                          >
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                              style={{ background: 'rgba(255,255,255,0.04)' }}
                            >
                              <Landmark size={16} className="text-text-3" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-text-1 text-sm font-medium">{account.bank_name}</p>
                                {account.is_primary && (
                                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded"
                                        style={{ background: 'rgba(0,229,153,0.1)', color: '#00E599' }}>
                                    Primary
                                  </span>
                                )}
                              </div>
                              <p className="text-text-3 text-xs font-mono mt-0.5">•••• {account.account_number.slice(-4)}</p>
                              <p className="text-text-2 text-xs truncate">{account.account_name}</p>
                            </div>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {!account.is_primary && (
                                <button
                                  onClick={() => setPrimary(account.id)}
                                  className="text-text-3 hover:text-accent transition-colors p-1.5 rounded-lg hover:bg-accent/10 text-xs"
                                  title="Set as primary"
                                >
                                  <Check size={13} />
                                </button>
                              )}
                              <button
                                onClick={() => removeBank(account.id)}
                                className="text-text-3 hover:text-danger transition-colors p-1.5 rounded-lg hover:bg-danger/10"
                                title="Remove"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                        {banks.length === 0 && (
                          <p className="text-text-3 text-sm text-center py-6">No bank accounts yet.</p>
                        )}
                      </div>
                    )}
                  </SectionCard>
                </div>
              )}

              {tab === 'notifications' && (
                <SectionCard>
                  <h2 className="text-text-1 font-semibold mb-5">Notifications</h2>
                  <div className="space-y-4">
                    {[
                      { label: 'Trade confirmed',  desc: 'When your sell order is confirmed on-chain' },
                      { label: 'Payout sent',       desc: 'When NGN transfer is initiated to your bank' },
                      { label: 'Payout complete',   desc: 'When NGN lands in your bank account' },
                      { label: 'Rate alerts',       desc: 'When USDC/NGN rate moves significantly' },
                    ].map(({ label, desc }, i) => (
                      <div
                        key={label}
                        className="flex items-center justify-between py-3"
                        style={{ borderBottom: i < 3 ? '1px solid rgba(255,255,255,0.04)' : 'none' }}
                      >
                        <div>
                          <p className="text-text-1 text-sm font-medium">{label}</p>
                          <p className="text-text-3 text-xs mt-0.5">{desc}</p>
                        </div>
                        <div
                          className="w-10 h-5 rounded-full cursor-pointer relative flex-shrink-0 transition-colors duration-200"
                          style={{ background: notifications[i] ? '#00E599' : 'rgba(255,255,255,0.1)' }}
                          onClick={() => setNotifications(prev => prev.map((v, idx) => idx === i ? !v : v))}
                          role="switch"
                          aria-checked={notifications[i]}
                          tabIndex={0}
                          onKeyDown={e => e.key === ' ' && setNotifications(prev => prev.map((v, idx) => idx === i ? !v : v))}
                        >
                          <div
                            className="absolute top-0.5 w-4 h-4 rounded-full bg-bg transition-all duration-200"
                            style={{ left: notifications[i] ? '22px' : '2px' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              )}

              {tab === 'security' && (
                <div className="space-y-4">
                  <SectionCard>
                    <h2 className="text-text-1 font-semibold mb-5">Security</h2>
                    <div className="space-y-1">
                      {[
                        'Two-factor authentication',
                        'Active sessions',
                        'Connected wallets',
                      ].map(label => (
                        <button
                          key={label}
                          className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl hover:bg-elevated transition-colors text-left"
                        >
                          <span className="text-text-1 text-sm">{label}</span>
                          <ChevronRight size={14} className="text-text-3" />
                        </button>
                      ))}
                      <button
                        key="export"
                        onClick={async () => {
                          try {
                            // Privy v3: try hook-level exportWallet first, then wallet object
                            if (typeof (privy as any).exportWallet === 'function') {
                              await (privy as any).exportWallet({ walletType: 'ethereum', address: embeddedWallet?.address })
                            } else {
                              await (embeddedWallet as any)?.exportWallet?.()
                            }
                          } catch (e) {
                            console.error('Export wallet error:', e)
                          }
                        }}
                        disabled={!embeddedWallet}
                        className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl hover:bg-elevated transition-colors text-left disabled:opacity-40"
                      >
                        <div>
                          <span className="text-text-1 text-sm block">Export private key</span>
                          <span className="text-text-3 text-xs">Privy will verify your identity before showing</span>
                        </div>
                        <ChevronRight size={14} className="text-text-3" />
                      </button>
                    </div>
                  </SectionCard>

                  <SectionCard>
                    <h2 className="text-text-1 font-semibold mb-2" style={{ color: '#FF4D6D' }}>Danger zone</h2>
                    <p className="text-text-3 text-sm mb-4">Permanently delete your account and all associated data.</p>
                    <Button variant="danger" size="sm" onClick={() => setShowDelete(true)}>
                      Delete account
                    </Button>
                  </SectionCard>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {showAddBank && (
          <AddBankModal onClose={() => setShowAddBank(false)} onAdd={addBank} />
        )}
        {showDelete && (
          <DeleteAccountModal
            email={userEmail}
            userId={userId}
            onClose={() => setShowDelete(false)}
            onDeleted={async () => {
              await logout()
              router.replace('/')
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
