'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePrivy, useLoginWithEmail, useWallets } from '@privy-io/react-auth'
import { Mail, ArrowRight, ChevronLeft, User, Phone, Check, RotateCcw, Loader2, Copy } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { OTPInput } from '@/components/ui/OTPInput'

type Step = 'email' | 'otp' | 'profile' | 'phone' | 'intwallet'

const PROGRESS_STEPS: Step[]                     = ['otp', 'profile', 'phone', 'intwallet']
const STEP_LABELS: Partial<Record<Step, string>> = { otp: 'Verify', profile: 'Profile', phone: 'Phone', intwallet: 'Wallet' }

const RESEND_SECONDS = 60

const slide = {
  enter: (d: number) => ({ x: d > 0 ? 52 : -52, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:  (d: number) => ({ x: d > 0 ? -52 : 52, opacity: 0 }),
}
const SPRING = { type: 'spring' as const, stiffness: 400, damping: 40 }

export default function SignUpPage() {
  const router = useRouter()
  const { ready, authenticated, user } = usePrivy()
  const { wallets } = useWallets()

  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')
  const internalAddress = embeddedWallet?.address ?? ''

  const [step, setStep]           = useState<Step>('email')
  const [direction, setDir]       = useState(1)
  const [email, setEmail]         = useState('')
  const [otpError, setOtpError]   = useState(false)
  const [countdown, setCountdown] = useState(RESEND_SECONDS)
  const [fullName, setFullName]   = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [addressCopied, setAddressCopied] = useState(false)

  // Phone 2FA step
  const [phoneInput, setPhoneInput]         = useState('')
  const [phoneOtpError, setPhoneOtpError]   = useState(false)
  const [phoneCountdown, setPhoneCountdown] = useState(0)
  const [phoneSending, setPhoneSending]     = useState(false)
  const [phoneVerifying, setPhoneVerifying] = useState(false)
  const [phoneSendErr, setPhoneSendErr]     = useState('')
  const [phoneCodeReady, setPhoneCodeReady] = useState(false)

  const stepRef = useRef<Step>('email')
  useEffect(() => { stepRef.current = step }, [step])

  const { sendCode, loginWithCode, state: emailState } = useLoginWithEmail({
    onComplete: () => {
      if (stepRef.current === 'otp') go('profile')
    },
    onError: () => setOtpError(true),
  })

  const currentIdx = PROGRESS_STEPS.indexOf(step)

  useEffect(() => {
    if (!ready) return
    if (authenticated && step === 'email') router.replace('/dashboard')
  }, [ready, authenticated, step, router])

  useEffect(() => {
    if (step !== 'otp') return
    setCountdown(RESEND_SECONDS)
    const t = setInterval(() => setCountdown(s => (s <= 1 ? 0 : s - 1)), 1000)
    return () => clearInterval(t)
  }, [step])

  const go = (next: Step, dir = 1) => { setDir(dir); setStep(next) }

  const handleSendCode = async () => {
    if (!email.trim()) return
    await sendCode({ email })
    go('otp')
  }

  const handleOTPComplete = async (code: string) => {
    setOtpError(false)
    await loginWithCode({ code })
  }

  const handleResend = async () => {
    await sendCode({ email })
    setCountdown(RESEND_SECONDS)
    setOtpError(false)
  }

  const handleProfileContinue = async () => {
    if (!user?.id) { go('phone'); return }
    setProfileSaving(true)
    await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, email: user.email?.address ?? email, fullName }),
    }).catch(() => {})
    await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, tradeConfirmed: true, payoutSent: true, payoutComplete: true, rateAlerts: false, depositReceived: true }),
    }).catch(() => {})
    setProfileSaving(false)
    go('phone')
  }

  const startPhoneCountdown = () => {
    setPhoneCountdown(60)
    const t = setInterval(() => setPhoneCountdown(s => { if (s <= 1) { clearInterval(t); return 0 } return s - 1 }), 1000)
  }

  const handlePhoneSend = async () => {
    if (!phoneInput.trim() || !user?.id) return
    setPhoneSending(true)
    setPhoneSendErr('')
    try {
      const res = await fetch('/api/phone/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, phone: phoneInput.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { setPhoneSendErr(data.error ?? 'Failed to send code.'); return }
      setPhoneCodeReady(true)
      startPhoneCountdown()
    } finally {
      setPhoneSending(false)
    }
  }

  const handlePhoneOTPComplete = async (code: string) => {
    if (!user?.id) return
    setPhoneOtpError(false)
    setPhoneVerifying(true)
    try {
      const res = await fetch('/api/phone/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, phone: phoneInput.trim(), otp: code }),
      })
      if (!res.ok) { setPhoneOtpError(true); return }
      go('intwallet')
    } finally {
      setPhoneVerifying(false)
    }
  }

  const isSending   = emailState.status === 'sending-code'
  const isVerifying = emailState.status === 'submitting-code'

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Progress bar */}
      {step !== 'email' && (
        <motion.div
          initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
          className="flex items-center justify-center gap-2 mb-8"
        >
          {PROGRESS_STEPS.map((s, i) => {
            const done    = i < currentIdx
            const current = i === currentIdx
            return (
              <div key={s + i} className="flex items-center gap-2">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono transition-all duration-300"
                  style={{
                    background: done ? 'var(--color-accent)' : current ? 'var(--accent-dim)' : 'var(--border-subtle)',
                    border: current ? '1px solid var(--accent-border)' : '1px solid transparent',
                    color:  done ? 'var(--color-bg)' : current ? 'var(--color-accent)' : 'var(--color-text-3)',
                  }}
                >
                  {done ? <Check size={11} /> : i + 1}
                </div>
                <span className="text-xs font-mono hidden sm:block" style={{ color: current ? 'var(--color-text-2)' : 'var(--color-text-3)' }}>
                  {STEP_LABELS[s]}
                </span>
                {i < PROGRESS_STEPS.length - 1 && (
                  <div className="w-5 h-px transition-colors duration-300"
                       style={{ background: done ? 'var(--color-accent)' : 'var(--border-subtle)' }} />
                )}
              </div>
            )
          })}
        </motion.div>
      )}

      <div
        className="rounded-2xl overflow-hidden"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-subtle)' }}
      >
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            variants={slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={SPRING}
            className="p-6"
          >
            {/* ── Email ── */}
            {step === 'email' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Create account</h1>
                <p className="text-text-3 text-sm mb-7">Sign up with your email address</p>
                <div className="space-y-4">
                  <Input
                    label="Email address"
                    type="email"
                    placeholder="you@example.com"
                    prefix={<Mail size={14} />}
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && email.trim() && handleSendCode()}
                    autoFocus
                  />
                  <Button fullWidth disabled={!email.trim() || isSending} onClick={handleSendCode}>
                    {isSending
                      ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" /> Sending code</span>
                      : <>Continue <ArrowRight size={14} /></>}
                  </Button>
                </div>
              </div>
            )}

            {/* ── OTP ── */}
            {step === 'otp' && (
              <div>
                <button onClick={() => go('email', -1)} className="flex items-center gap-1.5 text-text-3 hover:text-text-2 transition-colors text-sm mb-6">
                  <ChevronLeft size={15} /> Back
                </button>
                <div className="text-center mb-8">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4"
                       style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-dim)' }}>
                    <Mail size={20} style={{ color: 'var(--color-accent)' }} />
                  </div>
                  <h2 className="text-text-1 font-display font-bold text-xl mb-1">Check your inbox</h2>
                  <p className="text-text-3 text-sm">We sent a 6-digit code to</p>
                  <p className="text-text-2 text-sm font-medium mt-0.5">{email}</p>
                </div>
                <div className="mb-6">
                  <OTPInput onComplete={handleOTPComplete} error={otpError} disabled={isVerifying} />
                  {otpError && (
                    <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="text-center text-danger text-xs mt-3">
                      Incorrect code. Try again.
                    </motion.p>
                  )}
                  {isVerifying && (
                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-text-3 text-xs mt-3 flex items-center justify-center gap-2">
                      <span className="w-3 h-3 border-2 border-text-3/40 border-t-text-3 rounded-full animate-spin" />
                      Verifying
                    </motion.p>
                  )}
                </div>
                <div className="text-center">
                  {countdown > 0 ? (
                    <p className="text-text-3 text-xs">Resend in <span className="font-mono tabular text-text-2">{countdown}s</span></p>
                  ) : (
                    <button onClick={handleResend} className="flex items-center gap-1.5 text-accent text-xs mx-auto hover:opacity-75 transition-opacity">
                      <RotateCcw size={11} /> Resend OTP
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* ── Profile ── */}
            {step === 'profile' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Set up your profile</h1>
                <p className="text-text-3 text-sm mb-6">We need a few details for payouts</p>
                <div className="space-y-4">
                  <Input label="Full legal name" type="text" placeholder="As it appears on your bank account" prefix={<User size={14} />} autoFocus value={fullName} onChange={e => setFullName(e.target.value)} />
                  <div>
                    <label className="block text-xs font-mono tracking-[0.12em] text-text-3 uppercase mb-2">Country</label>
                    <div className="flex items-center justify-between px-3.5 py-3 rounded-xl text-sm"
                         style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}>
                      <span className="text-text-1 flex items-center gap-2"><span>🇳🇬</span> Nigeria</span>
                      <span className="text-text-3 text-xs font-mono">More countries soon</span>
                    </div>
                  </div>
                  <div className="flex gap-3 pt-2">
                    <Button variant="secondary" onClick={() => go('otp', -1)} className="flex-shrink-0">
                      <ChevronLeft size={15} />
                    </Button>
                    <Button fullWidth onClick={handleProfileContinue} disabled={profileSaving}>
                      {profileSaving
                        ? <><Loader2 size={14} className="animate-spin" /> Saving</>
                        : <>Continue <ArrowRight size={14} /></>}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* ── Phone 2FA ── */}
            {step === 'phone' && (
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                       style={{ background: 'var(--accent-dim)' }}>
                    <Phone size={18} style={{ color: 'var(--color-accent)' }} />
                  </div>
                  <div>
                    <h1 className="text-text-1 font-display font-bold text-xl">Verify your phone</h1>
                    <p className="text-text-3 text-sm">Required for 2FA on transfers</p>
                  </div>
                </div>

                {!phoneCodeReady ? (
                  <div className="space-y-4">
                    <div>
                      <label className="block font-mono text-[9px] tracking-widest text-text-3 uppercase mb-2">Phone number</label>
                      <div className="flex items-center gap-2 rounded-xl px-4 py-3"
                           style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)' }}>
                        <Phone size={14} className="text-text-3 flex-shrink-0" />
                        <input
                          type="tel"
                          placeholder="+234 8xx xxx xxxx"
                          value={phoneInput}
                          onChange={e => setPhoneInput(e.target.value)}
                          onKeyDown={e => e.key === 'Enter' && phoneInput.trim() && handlePhoneSend()}
                          autoFocus
                          className="flex-1 bg-transparent text-sm text-text-1 outline-none placeholder:text-text-3"
                        />
                      </div>
                      <p className="text-text-3 text-xs mt-1.5">Include country code, e.g. +234 for Nigeria</p>
                      {phoneSendErr && <p className="text-danger text-xs mt-2">{phoneSendErr}</p>}
                    </div>
                    <div className="flex gap-3">
                      <Button variant="secondary" onClick={() => go('profile', -1)} className="flex-shrink-0">
                        <ChevronLeft size={15} />
                      </Button>
                      <Button fullWidth onClick={handlePhoneSend} disabled={!phoneInput.trim() || phoneSending}>
                        {phoneSending
                          ? <><span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" /> Sending code</>
                          : <>Send code <ArrowRight size={14} /></>}
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <div className="text-center mb-6">
                      <p className="text-text-3 text-sm">Code sent to</p>
                      <p className="text-text-2 text-sm font-medium">{phoneInput}</p>
                    </div>
                    <div className="mb-5">
                      <OTPInput onComplete={handlePhoneOTPComplete} error={phoneOtpError} disabled={phoneVerifying} />
                      {phoneOtpError && (
                        <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                          className="text-center text-danger text-xs mt-3">
                          Incorrect code. Try again.
                        </motion.p>
                      )}
                      {phoneVerifying && (
                        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                          className="text-center text-text-3 text-xs mt-3 flex items-center justify-center gap-2">
                          <span className="w-3 h-3 border-2 border-text-3/40 border-t-text-3 rounded-full animate-spin" />
                          Verifying
                        </motion.p>
                      )}
                    </div>
                    <div className="text-center">
                      {phoneCountdown > 0 ? (
                        <p className="text-text-3 text-xs">Resend in <span className="font-mono tabular text-text-2">{phoneCountdown}s</span></p>
                      ) : (
                        <button onClick={() => { handlePhoneSend(); setPhoneOtpError(false) }}
                          disabled={phoneSending}
                          className="flex items-center gap-1.5 text-accent text-xs mx-auto hover:opacity-75 transition-opacity disabled:opacity-40">
                          <RotateCcw size={11} /> Resend code
                        </button>
                      )}
                    </div>
                    {phoneSendErr && <p className="text-danger text-xs text-center mt-2">{phoneSendErr}</p>}
                    <button onClick={() => { setPhoneCodeReady(false); setPhoneOtpError(false); setPhoneCountdown(0) }}
                      className="w-full text-center text-text-3 text-xs mt-3 hover:text-text-2 transition-colors">
                      Change number
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* ── Internal wallet reveal ── */}
            {step === 'intwallet' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Your wallet is ready</h1>
                <p className="text-text-3 text-sm mb-6">A SendAM wallet has been generated for you on Arc</p>

                <div
                  className="rounded-xl p-4 mb-4"
                  style={{
                    background: 'var(--color-elevated)',
                    border: '1px solid var(--accent-dim)',
                  }}
                >
                  <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-2">Your SendAM wallet</p>
                  {internalAddress ? (
                    <div className="flex items-start gap-2">
                      <p className="font-mono text-xs text-accent break-all leading-relaxed flex-1">{internalAddress}</p>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(internalAddress).catch(() => {})
                          setAddressCopied(true)
                          setTimeout(() => setAddressCopied(false), 1800)
                        }}
                        className="flex-shrink-0 mt-0.5 text-text-3 hover:text-accent transition-colors"
                      >
                        {addressCopied ? <Check size={13} style={{ color: 'var(--color-accent)' }} /> : <Copy size={13} />}
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 py-1">
                      <span className="w-3.5 h-3.5 border-2 rounded-full animate-spin flex-shrink-0" style={{ borderColor: 'var(--accent-border)', borderTopColor: 'var(--color-accent)' }} />
                      <span className="font-mono text-xs text-text-3">Generating wallet…</span>
                    </div>
                  )}
                  <p className="text-text-3 text-xs mt-3 leading-relaxed">
                    Fund this address with USDC on Arc to start selling. Secured by Privy — no seed phrase to store by default.
                  </p>
                </div>

                <div
                  className="rounded-xl p-4 mb-6"
                  style={{ background: 'var(--warning-dim)', border: '1px solid rgba(255,200,0,0.12)' }}
                >
                  <p className="text-[11px] font-semibold mb-1" style={{ color: 'var(--color-warning)' }}>Back up your private key</p>
                  <p className="text-text-3 text-xs leading-relaxed mb-3">
                    Your private key is the only way to recover your wallet if you lose access. Export and store it somewhere safe.
                  </p>
                  <button
                    onClick={async () => {
                      try { await (embeddedWallet as any)?.exportWallet?.() }
                      catch (e) { console.error('Export wallet error:', e) }
                    }}
                    disabled={!embeddedWallet}
                    className="text-xs font-medium transition-opacity disabled:opacity-40"
                    style={{ color: 'var(--color-warning)' }}
                  >
                    Export private key →
                  </button>
                </div>

                <p className="text-text-3 text-xs mb-4 text-center">You can also export from Settings → Security at any time.</p>

                <div className="flex gap-3">
                  <Button variant="secondary" onClick={() => go('phone', -1)} className="flex-shrink-0">
                    <ChevronLeft size={15} />
                  </Button>
                  <Button
                    fullWidth
                    onClick={() => { setFinishing(true); setTimeout(() => router.replace('/dashboard'), 1200) }}
                    disabled={finishing}
                  >
                    {finishing
                      ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" /> Setting up</span>
                      : <>Go to dashboard <ArrowRight size={14} /></>}
                  </Button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="text-center text-sm text-text-3 mt-6">
        Already have an account?{' '}
        <Link href="/sign-in" className="text-accent hover:opacity-80 transition-opacity font-medium">
          Sign in
        </Link>
      </p>
    </motion.div>
  )
}
