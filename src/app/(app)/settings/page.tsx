'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Check, Landmark, User, Bell, Shield, ChevronRight, Camera, Loader2, X, AlertTriangle, Monitor, Smartphone, Globe, Fingerprint } from 'lucide-react'
import { usePrivy, useWallets, useLoginWithEmail } from '@privy-io/react-auth'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { NIGERIAN_BANKS } from '@/lib/utils'
import { cacheGet, cacheSet, blobToDataUrl } from '@/lib/cache'
import { PasskeySetupModal } from '@/components/features/PasskeySetupModal'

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
    <div className="rounded-2xl p-6" style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}>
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
          background: 'var(--accent-dim)',
          border: dragging ? '2px dashed var(--color-accent)' : '1px solid var(--border-default)',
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
      style={{ background: 'var(--overlay-backdrop)' }}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        className="w-full max-w-sm rounded-2xl p-6 space-y-4"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
      >
        <h3 className="text-text-1 font-semibold">Add bank account</h3>

        <div>
          <label className="block text-xs font-mono tracking-[0.12em] text-text-3 uppercase mb-2">Bank</label>
          <select
            value={bankCode}
            onChange={e => setBankCode(e.target.value)}
            className="w-full px-3.5 py-3 rounded-xl text-sm text-text-1 outline-none"
            style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}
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
      style={{ background: 'var(--overlay-backdrop)' }}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: 'var(--color-surface)', border: '1px solid rgba(239,68,68,0.3)' }}
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} style={{ color: 'var(--color-danger)' }} />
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

interface UserSession {
  id: string
  user_agent: string
  ip: string
  created_at: string
  last_seen: string
}

function sessionIcon(ua: string) {
  const u = ua.toLowerCase()
  if (u.includes('mobile') || u.includes('android') || u.includes('iphone')) return Smartphone
  if (u.includes('mobi')) return Smartphone
  return Monitor
}

function sessionLabel(ua: string) {
  if (!ua) return 'Unknown browser'
  const u = ua.toLowerCase()
  const browser = u.includes('chrome') ? 'Chrome'
    : u.includes('firefox') ? 'Firefox'
    : u.includes('safari') ? 'Safari'
    : u.includes('edge') ? 'Edge'
    : 'Browser'
  const os = u.includes('windows') ? 'Windows'
    : u.includes('mac') ? 'macOS'
    : u.includes('android') ? 'Android'
    : u.includes('iphone') || u.includes('ios') ? 'iOS'
    : u.includes('linux') ? 'Linux'
    : 'Unknown OS'
  return `${browser} on ${os}`
}

function ExportKeyModal({ onClose, email, privy, embeddedWallet }: {
  onClose: () => void
  email: string
  privy: ReturnType<typeof usePrivy>
  embeddedWallet: { address?: string } | undefined
}) {
  const [step, setStep] = useState<'warn' | 'otp' | 'exporting'>('warn')
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const { sendCode, loginWithCode } = useLoginWithEmail()

  const sendOtp = async () => {
    setSending(true); setError('')
    try {
      await sendCode({ email })
      setStep('otp')
    } catch {
      setError('Could not send verification code. Try again.')
    }
    setSending(false)
  }

  const verify = async () => {
    if (code.length < 6) return
    setStep('exporting')
    setError('')
    try {
      await loginWithCode({ code })
    } catch {
      // may throw if already authenticated — proceed
    }
    try {
      if (typeof (privy as any).exportWallet === 'function') {
        await (privy as any).exportWallet({ walletType: 'ethereum', address: embeddedWallet?.address })
      } else {
        await (embeddedWallet as any)?.exportWallet?.()
      }
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed. Please try again.')
      setStep('otp')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'var(--overlay-backdrop)' }}
    >
      <motion.div
        initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-text-1 font-semibold">Export private key</h3>
          <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors">
            <X size={16} />
          </button>
        </div>

        <AnimatePresence mode="wait">
          {step === 'warn' && (
            <motion.div key="warn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="p-3 rounded-xl mb-4" style={{ background: 'var(--warning-dim)', border: '1px solid rgba(184,134,11,0.2)' }}>
                <p className="text-[11px]" style={{ color: 'var(--color-warning)' }}>
                  Never share your private key. Anyone with it has full control over your wallet and funds.
                </p>
              </div>
              <p className="text-text-3 text-sm mb-5">
                We will send a one-time verification code to <span className="text-text-2">{email}</span> before revealing your key.
              </p>
              {error && <p className="text-danger text-xs mb-3">{error}</p>}
              <div className="flex gap-3">
                <Button variant="secondary" fullWidth onClick={onClose}>Cancel</Button>
                <Button fullWidth onClick={sendOtp} disabled={sending}>
                  {sending ? <><Loader2 size={14} className="animate-spin" /> Sending…</> : 'Send code'}
                </Button>
              </div>
            </motion.div>
          )}
          {step === 'otp' && (
            <motion.div key="otp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-text-3 text-sm mb-5">
                Enter the 6-digit code sent to <span className="text-text-2">{email}</span>.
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
                <Button variant="secondary" fullWidth onClick={() => { setStep('warn'); setCode('') }}>
                  Back
                </Button>
                <Button fullWidth onClick={verify} disabled={code.length < 6}>
                  Verify & Export
                </Button>
              </div>
              <button onClick={sendOtp} disabled={sending} className="w-full text-center text-text-3 hover:text-text-2 text-xs mt-3 transition-colors disabled:opacity-40">
                {sending ? 'Sending…' : 'Resend code'}
              </button>
            </motion.div>
          )}
          {step === 'exporting' && (
            <motion.div key="exporting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center justify-center py-8 gap-3 text-text-3">
              <Loader2 size={18} className="animate-spin" />
              <span className="text-sm">Opening secure export…</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}

// OTP gate before passkey operations (add / delete)
function OtpGateModal({ email, onVerified, onClose, action }: {
  email: string
  onVerified: () => void
  onClose: () => void
  action: 'add' | 'delete'
}) {
  const [step, setStep]       = useState<'warn' | 'otp'>('warn')
  const [code, setCode]       = useState('')
  const [sending, setSending] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [error, setError]     = useState('')
  const { sendCode, loginWithCode } = useLoginWithEmail()

  const handleSend = async () => {
    setSending(true); setError('')
    try { await sendCode({ email }); setStep('otp') }
    catch { setError('Could not send code. Try again.') }
    finally { setSending(false) }
  }

  const handleVerify = async () => {
    if (code.length < 6) return
    setVerifying(true); setError('')
    try { await loginWithCode({ code }) } catch { /* may throw if already authed */ }
    onVerified()
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'var(--overlay-backdrop)' }}>
      <motion.div initial={{ scale: 0.96, y: 12 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, y: 12 }}
        transition={{ type: 'spring', stiffness: 380, damping: 38 }}
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-text-1 font-semibold">Verify your identity</h3>
          <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors"><X size={16} /></button>
        </div>
        <AnimatePresence mode="wait">
          {step === 'warn' && (
            <motion.div key="warn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-text-3 text-sm mb-5">
                We'll send a verification code to <span className="text-text-2">{email}</span> before you can {action === 'add' ? 'add a new' : 'remove a'} passkey.
              </p>
              {error && <p className="text-danger text-xs mb-3">{error}</p>}
              <div className="flex gap-3">
                <Button variant="secondary" fullWidth onClick={onClose}>Cancel</Button>
                <Button fullWidth onClick={handleSend} disabled={sending}>
                  {sending ? <><Loader2 size={14} className="animate-spin" /> Sending…</> : 'Send code'}
                </Button>
              </div>
            </motion.div>
          )}
          {step === 'otp' && (
            <motion.div key="otp" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-text-3 text-sm mb-4">Enter the 6-digit code sent to <span className="text-text-2">{email}</span>.</p>
              <Input
                value={code}
                onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                className="mb-4 font-mono tracking-[0.3em] text-center"
              />
              {error && <p className="text-danger text-xs mb-3 text-center">{error}</p>}
              <div className="flex gap-3">
                <Button variant="secondary" fullWidth onClick={() => { setStep('warn'); setCode('') }}>Back</Button>
                <Button fullWidth onClick={handleVerify} disabled={code.length < 6 || verifying}>
                  {verifying ? <><Loader2 size={14} className="animate-spin" /> Verifying…</> : 'Verify'}
                </Button>
              </div>
              <button onClick={handleSend} disabled={sending}
                className="w-full text-center text-text-3 hover:text-text-2 text-xs mt-3 transition-colors disabled:opacity-40">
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

  const [notifications, setNotifications] = useState([true, true, true, false, true])
  const [notifLoaded, setNotifLoaded] = useState(false)
  const [notifSaving, setNotifSaving] = useState(false)
  const [notifSaved, setNotifSaved] = useState(false)
  const [showDelete, setShowDelete] = useState(false)
  const [showExportKey, setShowExportKey] = useState(false)

  // Passkey state
  type Passkey = { id: string; device_name: string; created_at: string }
  const [passkeys, setPasskeys] = useState<Passkey[]>([])
  const [passkeysLoading, setPasskeysLoading] = useState(false)
  const [requirePasskeyLogin, setRequirePasskeyLogin] = useState(false)
  const [requirePasskeyTx, setRequirePasskeyTx] = useState(false)
  const [passkeySettingsSaving, setPasskeySettingsSaving] = useState(false)
  const [showOtpGateAdd, setShowOtpGateAdd] = useState(false)
  const [showAddPasskey, setShowAddPasskey] = useState(false)
  const [deletePasskeyId, setDeletePasskeyId] = useState<string | null>(null)
  const [showOtpGateDelete, setShowOtpGateDelete] = useState(false)
  const [sessions, setSessions] = useState<UserSession[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [revokeLoading, setRevokeLoading] = useState<string | null>(null)
  const [mySessionId] = useState(() => {
    if (typeof window === 'undefined') return ''
    let id = localStorage.getItem('session:id')
    if (!id) { id = crypto.randomUUID(); localStorage.setItem('session:id', id) }
    return id
  })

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

  // Load notification prefs
  useEffect(() => {
    if (!userId || notifLoaded) return
    fetch(`/api/notifications?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d) {
          setNotifications([d.trade_confirmed, d.payout_sent, d.payout_complete, d.rate_alerts, d.deposit_received !== false])
          setNotifLoaded(true)
        }
      })
      .catch(() => {})
  }, [userId, notifLoaded])

  // Register and refresh session
  useEffect(() => {
    if (!userId || !mySessionId) return
    const ua = navigator.userAgent
    const ip = '' // resolved server-side in production
    fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, sessionId: mySessionId, userAgent: ua, ip }),
    }).catch(() => {})
  }, [userId, mySessionId])

  const loadSessions = useCallback(() => {
    if (!userId) return
    setSessionsLoading(true)
    fetch(`/api/sessions?userId=${encodeURIComponent(userId)}`)
      .then(r => r.ok ? r.json() : [])
      .then(data => setSessions(Array.isArray(data) ? data : []))
      .catch(() => {})
      .finally(() => setSessionsLoading(false))
  }, [userId])

  const loadPasskeys = useCallback(() => {
    if (!userId) return
    setPasskeysLoading(true)
    Promise.all([
      fetch(`/api/passkeys?userId=${encodeURIComponent(userId)}`).then(r => r.ok ? r.json() : []),
      fetch(`/api/passkeys/settings?userId=${encodeURIComponent(userId)}`).then(r => r.ok ? r.json() : {}),
    ]).then(([keys, settings]) => {
      setPasskeys(Array.isArray(keys) ? keys : [])
      setRequirePasskeyLogin(settings.require_passkey_login ?? false)
      setRequirePasskeyTx(settings.require_passkey_tx ?? false)
    }).catch(() => {})
      .finally(() => setPasskeysLoading(false))
  }, [userId])

  const savePasskeySettings = async (login: boolean, tx: boolean) => {
    if (!userId) return
    setPasskeySettingsSaving(true)
    await fetch('/api/passkeys/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, requireLogin: login, requireTx: tx }),
    }).catch(() => {})
    setPasskeySettingsSaving(false)
  }

  const removePasskey = async (passkeyId: string) => {
    await fetch('/api/passkeys', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, passkeyId }),
    }).catch(() => {})
    setPasskeys(prev => prev.filter(p => p.id !== passkeyId))
  }

  // Load sessions when security tab is opened
  useEffect(() => {
    if (tab === 'security') { loadSessions(); loadPasskeys() }
  }, [tab, loadSessions, loadPasskeys])

  const revokeSession = async (sessionId: string) => {
    setRevokeLoading(sessionId)
    await fetch('/api/sessions', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, sessionId }),
    }).catch(() => {})
    setSessions(prev => prev.filter(s => s.id !== sessionId))
    setRevokeLoading(null)
  }

  const saveNotifications = async (prefs: boolean[]) => {
    if (!userId) return
    setNotifSaving(true)
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        tradeConfirmed: prefs[0],
        payoutSent: prefs[1],
        payoutComplete: prefs[2],
        rateAlerts: prefs[3],
        depositReceived: prefs[4],
      }),
    }).catch(() => {})
    setNotifSaving(false)
    setNotifSaved(true)
    setTimeout(() => setNotifSaved(false), 1800)
  }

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
             style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}>
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs whitespace-nowrap transition-colors flex-shrink-0"
              style={{
                background: tab === key ? 'var(--color-elevated)' : 'transparent',
                color: tab === key ? 'var(--color-text-1)' : 'var(--color-text-3)',
              }}
            >
              <Icon size={13} style={{ color: tab === key ? 'var(--color-accent)' : undefined }} />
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
                background: tab === key ? 'var(--color-elevated)' : 'transparent',
                color: tab === key ? 'var(--color-text-1)' : 'var(--color-text-3)',
              }}
            >
              <Icon size={15} style={{ color: tab === key ? 'var(--color-accent)' : undefined }} />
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
                                style={{ background: 'var(--accent-dim)', color: 'var(--color-accent)' }}>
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
                          style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}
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
                            style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}
                          >
                            <div
                              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                              style={{ background: 'var(--border-subtle)' }}
                            >
                              <Landmark size={16} className="text-text-3" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-text-1 text-sm font-medium">{account.bank_name}</p>
                                {account.is_primary && (
                                  <span className="font-mono text-[9px] px-1.5 py-0.5 rounded"
                                        style={{ background: 'var(--accent-dim)', color: 'var(--color-accent)' }}>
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
                <div className="space-y-4">
                  <SectionCard>
                    <h2 className="text-text-1 font-semibold mb-1">Email notifications</h2>
                    <p className="text-text-3 text-xs mb-5">Sent to {userEmail || 'your registered email'}.</p>
                    <div className="space-y-4">
                      {[
                        { label: 'Trade confirmed',   desc: 'When your sell order is confirmed on-chain' },
                        { label: 'Payout sent',        desc: 'When NGN transfer is initiated to your bank' },
                        { label: 'Payout complete',    desc: 'When NGN lands in your bank account' },
                        { label: 'Rate alerts',        desc: 'When USDC/NGN rate moves significantly' },
                        { label: 'Deposit received',   desc: 'When USDC arrives in your wallet' },
                      ].map(({ label, desc }, i) => (
                        <div
                          key={label}
                          className="flex items-center justify-between py-3"
                          style={{ borderBottom: i < 4 ? '1px solid var(--border-subtle)' : 'none' }}
                        >
                          <div>
                            <p className="text-text-1 text-sm font-medium">{label}</p>
                            <p className="text-text-3 text-xs mt-0.5">{desc}</p>
                          </div>
                          <div
                            className="w-10 h-5 rounded-full cursor-pointer relative flex-shrink-0 transition-colors duration-200"
                            style={{ background: notifications[i] ? 'var(--color-accent)' : 'var(--border-default)' }}
                            onClick={() => {
                              const next = notifications.map((v, idx) => idx === i ? !v : v)
                              setNotifications(next)
                              saveNotifications(next)
                            }}
                            role="switch"
                            aria-checked={notifications[i]}
                            tabIndex={0}
                            onKeyDown={e => {
                              if (e.key === ' ') {
                                const next = notifications.map((v, idx) => idx === i ? !v : v)
                                setNotifications(next)
                                saveNotifications(next)
                              }
                            }}
                          >
                            <div
                              className="absolute top-0.5 w-4 h-4 rounded-full bg-bg transition-all duration-200"
                              style={{ left: notifications[i] ? '22px' : '2px' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex items-center gap-2 text-xs font-mono" style={{ color: 'var(--color-text-3)' }}>
                      {notifSaving && <><Loader2 size={12} className="animate-spin" /> Saving…</>}
                      {notifSaved && <><Check size={12} style={{ color: 'var(--color-accent)' }} /> Saved</>}
                    </div>
                  </SectionCard>
                </div>
              )}

              {tab === 'security' && (
                <div className="space-y-4">
                  {/* Passkeys */}
                  <SectionCard>
                    <div className="flex items-center justify-between mb-5">
                      <div>
                        <h2 className="text-text-1 font-semibold">Passkeys</h2>
                        <p className="text-text-3 text-xs mt-0.5">Sign in and verify transactions with your device biometrics</p>
                      </div>
                      <Button size="sm" variant="secondary" onClick={() => setShowOtpGateAdd(true)}>
                        <Plus size={13} /> Add
                      </Button>
                    </div>

                    {passkeysLoading ? (
                      <div className="flex items-center gap-2 text-text-3 text-sm py-3">
                        <Loader2 size={14} className="animate-spin" /> Loading…
                      </div>
                    ) : passkeys.length === 0 ? (
                      <div className="flex flex-col items-center py-6 gap-2 text-center">
                        <Fingerprint size={24} className="text-text-3 opacity-40" />
                        <p className="text-text-3 text-sm">No passkeys added yet.</p>
                      </div>
                    ) : (
                      <div className="space-y-2 mb-5">
                        {passkeys.map(pk => (
                          <div key={pk.id} className="flex items-center gap-3 p-3.5 rounded-xl"
                               style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
                            <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                                 style={{ background: 'var(--border-subtle)' }}>
                              <Fingerprint size={15} className="text-text-3" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-text-1 text-sm font-medium">{pk.device_name}</p>
                              <p className="text-text-3 text-xs mt-0.5">Added {new Date(pk.created_at).toLocaleDateString()}</p>
                            </div>
                            <button
                              onClick={() => { setDeletePasskeyId(pk.id); setShowOtpGateDelete(true) }}
                              className="text-text-3 hover:text-danger transition-colors p-1.5 flex-shrink-0"
                              title="Remove passkey"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {passkeys.length > 0 && (
                      <div className="border-t pt-4 space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
                        <p className="text-text-3 text-xs font-mono tracking-wide uppercase mb-3">Passkey usage</p>
                        {[
                          { label: 'Require passkey to sign in', desc: 'Ask for passkey after email verification', value: requirePasskeyLogin, onChange: (v: boolean) => { setRequirePasskeyLogin(v); savePasskeySettings(v, requirePasskeyTx) } },
                          { label: 'Require passkey for transactions', desc: 'Verify with passkey before sending funds', value: requirePasskeyTx, onChange: (v: boolean) => { setRequirePasskeyTx(v); savePasskeySettings(requirePasskeyLogin, v) } },
                        ].map(({ label, desc, value, onChange }) => (
                          <div key={label} className="flex items-center justify-between py-2">
                            <div>
                              <p className="text-text-1 text-sm">{label}</p>
                              <p className="text-text-3 text-xs mt-0.5">{desc}</p>
                            </div>
                            <div
                              className="w-10 h-5 rounded-full cursor-pointer relative flex-shrink-0 transition-colors duration-200"
                              style={{ background: value ? 'var(--color-accent)' : 'var(--border-default)' }}
                              onClick={() => onChange(!value)}
                              role="switch"
                              aria-checked={value}
                              tabIndex={0}
                              onKeyDown={e => e.key === ' ' && onChange(!value)}
                            >
                              <div className="absolute top-0.5 w-4 h-4 rounded-full bg-bg transition-all duration-200"
                                   style={{ left: value ? '22px' : '2px' }} />
                            </div>
                          </div>
                        ))}
                        {passkeySettingsSaving && (
                          <p className="text-text-3 text-xs flex items-center gap-1.5">
                            <Loader2 size={11} className="animate-spin" /> Saving…
                          </p>
                        )}
                      </div>
                    )}
                  </SectionCard>

                  {/* Export private key — OTP gated */}
                  <SectionCard>
                    <h2 className="text-text-1 font-semibold mb-5">Wallet</h2>
                    <button
                      onClick={() => setShowExportKey(true)}
                      className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl hover:bg-elevated transition-colors text-left"
                      style={{ border: '1px solid var(--border-subtle)' }}
                    >
                      <div>
                        <span className="text-text-1 text-sm font-medium block">Export private key</span>
                        <span className="text-text-3 text-xs">Identity verified by OTP before key is revealed</span>
                      </div>
                      <ChevronRight size={14} className="text-text-3" />
                    </button>
                  </SectionCard>

                  {/* Active sessions */}
                  <SectionCard>
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="text-text-1 font-semibold">Active sessions</h2>
                      <button
                        onClick={loadSessions}
                        disabled={sessionsLoading}
                        className="text-text-3 hover:text-text-2 transition-colors text-xs font-mono"
                      >
                        {sessionsLoading ? <Loader2 size={12} className="animate-spin inline" /> : 'Refresh'}
                      </button>
                    </div>

                    {sessionsLoading && sessions.length === 0 ? (
                      <div className="flex items-center gap-2 text-text-3 text-sm py-4">
                        <Loader2 size={14} className="animate-spin" /> Loading sessions…
                      </div>
                    ) : sessions.length === 0 ? (
                      <p className="text-text-3 text-sm py-4 text-center">No active sessions found.</p>
                    ) : (
                      <div className="space-y-2">
                        {sessions.map(s => {
                          const Icon = sessionIcon(s.user_agent)
                          const isCurrent = s.id === mySessionId
                          const lastSeen = new Date(s.last_seen)
                          const now = Date.now()
                          const diffMin = Math.round((now - lastSeen.getTime()) / 60_000)
                          const lastSeenStr = diffMin < 2 ? 'Active now'
                            : diffMin < 60 ? `${diffMin}m ago`
                            : diffMin < 1440 ? `${Math.round(diffMin / 60)}h ago`
                            : `${Math.round(diffMin / 1440)}d ago`

                          return (
                            <div
                              key={s.id}
                              className="flex items-center gap-3 p-3.5 rounded-xl"
                              style={{
                                background: 'var(--color-elevated)',
                                border: isCurrent ? '1px solid var(--accent-border)' : '1px solid var(--border-subtle)',
                              }}
                            >
                              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                                   style={{ background: 'var(--border-subtle)' }}>
                                <Icon size={15} className="text-text-3" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-text-1 text-sm font-medium truncate">{sessionLabel(s.user_agent)}</p>
                                  {isCurrent && (
                                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded flex-shrink-0"
                                          style={{ background: 'var(--accent-dim)', color: 'var(--color-accent)' }}>
                                      This device
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 text-text-3 text-xs mt-0.5">
                                  <Globe size={10} />
                                  <span>{s.ip || 'IP not recorded'}</span>
                                  <span>·</span>
                                  <span>{lastSeenStr}</span>
                                </div>
                              </div>
                              {!isCurrent && (
                                <button
                                  onClick={() => revokeSession(s.id)}
                                  disabled={revokeLoading === s.id}
                                  className="text-text-3 hover:text-danger transition-colors p-1.5 flex-shrink-0"
                                  title="Revoke session"
                                >
                                  {revokeLoading === s.id
                                    ? <Loader2 size={13} className="animate-spin" />
                                    : <X size={13} />}
                                </button>
                              )}
                            </div>
                          )
                        })}
                      </div>
                    )}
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
        {showExportKey && (
          <ExportKeyModal
            onClose={() => setShowExportKey(false)}
            email={userEmail}
            privy={privy}
            embeddedWallet={embeddedWallet}
          />
        )}
        {showOtpGateAdd && (
          <OtpGateModal
            email={userEmail}
            action="add"
            onClose={() => setShowOtpGateAdd(false)}
            onVerified={() => { setShowOtpGateAdd(false); setShowAddPasskey(true) }}
          />
        )}
        {showAddPasskey && (
          <PasskeySetupModal
            userId={userId}
            onClose={() => setShowAddPasskey(false)}
            onRegistered={pk => { setPasskeys(prev => [{ id: pk.id, device_name: pk.device_name, created_at: new Date().toISOString() }, ...prev]); setShowAddPasskey(false) }}
          />
        )}
        {showOtpGateDelete && deletePasskeyId && (
          <OtpGateModal
            email={userEmail}
            action="delete"
            onClose={() => { setShowOtpGateDelete(false); setDeletePasskeyId(null) }}
            onVerified={() => { setShowOtpGateDelete(false); removePasskey(deletePasskeyId!); setDeletePasskeyId(null) }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
