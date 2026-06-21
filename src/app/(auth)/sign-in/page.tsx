'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePrivy, useLoginWithEmail } from '@privy-io/react-auth'
import { Mail, ArrowRight, ChevronLeft, RotateCcw, Fingerprint, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { OTPInput } from '@/components/ui/OTPInput'

type Step = 'email' | 'otp' | 'passkey'

const RESEND_SECONDS = 60

const slide = {
  enter: (d: number) => ({ x: d > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:  (d: number) => ({ x: d > 0 ? -48 : 48, opacity: 0 }),
}
const SPRING = { type: 'spring' as const, stiffness: 420, damping: 42 }

export default function SignInPage() {
  const router = useRouter()
  const { ready, authenticated } = usePrivy()

  const { sendCode, loginWithCode, state: emailState } = useLoginWithEmail({
    onComplete: () => router.replace('/dashboard'),
    onError: () => setOtpError(true),
  })

  const [step, setStep]           = useState<Step>('email')
  const [direction, setDir]       = useState(1)
  const [email, setEmail]         = useState('')
  const [otpError, setOtpError]   = useState(false)
  const [countdown, setCountdown] = useState(RESEND_SECONDS)
  const [passkeyLoading, setPasskeyLoading] = useState(false)
  const [passkeyError, setPasskeyError]     = useState('')

  useEffect(() => {
    if (ready && authenticated) router.replace('/dashboard')
  }, [ready, authenticated, router])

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

  const handlePasskeySignIn = async () => {
    setPasskeyLoading(true)
    setPasskeyError('')
    go('passkey')
    try {
      const { startAuthentication } = await import('@simplewebauthn/browser')
      const optRes = await fetch('/api/passkeys/authenticate/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
      if (!optRes.ok) throw new Error('Could not start passkey sign-in')
      const { options } = await optRes.json()
      const authResp = await startAuthentication({ optionsJSON: options })
      const verRes = await fetch('/api/passkeys/authenticate/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ response: authResp, challenge: options.challenge }),
      })
      if (!verRes.ok) throw new Error('Passkey verification failed')
      const { email: resolvedEmail } = await verRes.json()
      // Auto-fill email and send OTP to complete Privy session
      if (resolvedEmail) {
        setEmail(resolvedEmail)
        await sendCode({ email: resolvedEmail })
        go('otp')
      } else {
        throw new Error('Could not identify account from passkey')
      }
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : ''
      if (msg.includes('cancelled') || msg.includes('NotAllowedError')) {
        go('email', -1)
      } else {
        setPasskeyError(msg || 'Passkey sign-in failed.')
      }
    } finally {
      setPasskeyLoading(false)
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
            {step === 'email' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Welcome back</h1>
                <p className="text-text-3 text-sm mb-7">Sign in with your email address</p>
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
                      : <>Send OTP <ArrowRight size={14} /></>}
                  </Button>
                  <div className="relative flex items-center gap-3">
                    <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
                    <span className="text-text-3 text-xs font-mono">or</span>
                    <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
                  </div>
                  <button
                    onClick={handlePasskeySignIn}
                    disabled={passkeyLoading}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                    style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)', color: 'var(--color-text-2)' }}
                  >
                    <Fingerprint size={16} style={{ color: 'var(--color-accent)' }} />
                    Sign in with passkey
                  </button>
                </div>
              </div>
            )}

            {step === 'passkey' && (
              <div className="flex flex-col items-center py-6 gap-4">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-border)' }}
                >
                  {passkeyLoading
                    ? <Loader2 size={28} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
                    : <Fingerprint size={28} style={{ color: 'var(--color-accent)' }} />
                  }
                </div>
                <div className="text-center">
                  <p className="text-text-1 font-semibold mb-1">
                    {passkeyLoading ? 'Waiting for your device…' : 'Passkey sign-in'}
                  </p>
                  {passkeyError
                    ? <p className="text-danger text-sm">{passkeyError}</p>
                    : <p className="text-text-3 text-sm">Use your fingerprint, face, or PIN</p>
                  }
                </div>
                {passkeyError && (
                  <div className="flex gap-3 w-full">
                    <Button variant="secondary" className="flex-1" onClick={() => { setPasskeyError(''); go('email', -1) }}>Back</Button>
                    <Button className="flex-1" onClick={handlePasskeySignIn}>Try again</Button>
                  </div>
                )}
                {!passkeyError && !passkeyLoading && (
                  <Button variant="secondary" onClick={() => go('email', -1)}>Use email instead</Button>
                )}
              </div>
            )}

            {step === 'otp' && (
              <div>
                <button
                  onClick={() => go('email', -1)}
                  className="flex items-center gap-1.5 text-text-3 hover:text-text-2 transition-colors text-sm mb-6"
                >
                  <ChevronLeft size={15} /> Back
                </button>

                <div className="text-center mb-8">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4"
                    style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-dim)' }}
                  >
                    <Mail size={20} style={{ color: 'var(--color-accent)' }} />
                  </div>
                  <h2 className="text-text-1 font-display font-bold text-xl mb-1">Check your inbox</h2>
                  <p className="text-text-3 text-sm">We sent a 6-digit code to</p>
                  <p className="text-text-2 text-sm font-medium mt-0.5">{email}</p>
                </div>

                <div className="mb-6">
                  <OTPInput onComplete={handleOTPComplete} error={otpError} disabled={isVerifying} />
                  {otpError && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                      className="text-center text-danger text-xs mt-3"
                    >
                      Incorrect code. Try again.
                    </motion.p>
                  )}
                  {isVerifying && (
                    <motion.p
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                      className="text-center text-text-3 text-xs mt-3 flex items-center justify-center gap-2"
                    >
                      <span className="w-3 h-3 border-2 border-text-3/40 border-t-text-3 rounded-full animate-spin" />
                      Verifying
                    </motion.p>
                  )}
                </div>

                <div className="text-center">
                  {countdown > 0 ? (
                    <p className="text-text-3 text-xs">
                      Resend in <span className="font-mono tabular text-text-2">{countdown}s</span>
                    </p>
                  ) : (
                    <button
                      onClick={handleResend}
                      className="flex items-center gap-1.5 text-accent text-xs mx-auto hover:opacity-75 transition-opacity"
                    >
                      <RotateCcw size={11} /> Resend OTP
                    </button>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="text-center text-sm text-text-3 mt-6">
        No account?{' '}
        <Link href="/sign-up" className="text-accent hover:opacity-80 transition-opacity font-medium">
          Sign up
        </Link>
      </p>
    </motion.div>
  )
}
