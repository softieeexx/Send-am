'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { usePrivy, useLoginWithEmail } from '@privy-io/react-auth'
import { Mail, Wallet, ArrowRight, ChevronLeft, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { OTPInput } from '@/components/ui/OTPInput'

type Step = 'method' | 'otp'

const RESEND_SECONDS = 60

const slide = {
  enter: (d: number) => ({ x: d > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:  (d: number) => ({ x: d > 0 ? -48 : 48, opacity: 0 }),
}
const SPRING = { type: 'spring' as const, stiffness: 420, damping: 42 }

export default function SignInPage() {
  const router = useRouter()
  const { ready, authenticated, connectWallet: privyConnectWallet } = usePrivy()

  const {
    sendCode,
    loginWithCode,
    state: emailState,
  } = useLoginWithEmail({
    onComplete: () => router.replace('/dashboard'),
    onError: () => setOtpError(true),
  })

  const [step, setStep]         = useState<Step>('method')
  const [direction, setDir]     = useState(1)
  const [tab, setTab]           = useState<'email' | 'wallet'>('email')
  const [email, setEmail]       = useState('')
  const [otpError, setOtpError] = useState(false)
  const [countdown, setCountdown] = useState(RESEND_SECONDS)
  const [walletLoading, setWalletLoading] = useState(false)
  const [walletError, setWalletError] = useState('')
  const walletAuthPendingRef = useRef(false)

  // Redirect if already authenticated — also clears pending flag so timeout no-ops
  useEffect(() => {
    if (ready && authenticated) {
      walletAuthPendingRef.current = false
      router.replace('/dashboard')
    }
  }, [ready, authenticated, router])

  // Countdown timer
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
    // onComplete / onError callbacks handle the rest
  }

  const handleResend = async () => {
    await sendCode({ email })
    setCountdown(RESEND_SECONDS)
    setOtpError(false)
  }

  const handleWalletConnect = async () => {
    setWalletLoading(true)
    setWalletError('')
    walletAuthPendingRef.current = true
    try {
      await privyConnectWallet()
      // Give Privy 500ms to propagate authenticated state.
      // If auth succeeds, the useEffect above clears the ref and redirects first.
      // If ref is still set after 500ms, the user dismissed without approving.
      setTimeout(() => {
        if (walletAuthPendingRef.current) {
          walletAuthPendingRef.current = false
          setWalletLoading(false)
          setWalletError('Connection cancelled.')
        }
      }, 500)
    } catch {
      walletAuthPendingRef.current = false
      setWalletLoading(false)
      setWalletError('Connection cancelled.')
    }
  }

  // Derived loading state from Privy email flow
  const isSending  = emailState.status === 'sending-code'
  const isVerifying = emailState.status === 'submitting-code'

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <div
        className="rounded-2xl overflow-hidden"
        style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.06)' }}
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

            {/* ── Method ── */}
            {step === 'method' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Welcome back</h1>
                <p className="text-text-3 text-sm mb-7">Choose how to sign in</p>

                {/* Tab switcher */}
                <div className="flex gap-1 p-1 bg-bg rounded-xl mb-6 border border-[rgba(255,255,255,0.05)]">
                  {(['email', 'wallet'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => setTab(t)}
                      className={[
                        'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                        tab === t ? 'bg-elevated text-text-1' : 'text-text-3 hover:text-text-2',
                      ].join(' ')}
                    >
                      {t === 'email' ? <Mail size={14} /> : <Wallet size={14} />}
                      {t === 'email' ? 'Email' : 'Wallet'}
                    </button>
                  ))}
                </div>

                {tab === 'email' ? (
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
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    <motion.div
                      key="wallet"
                      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                      className="text-center py-2"
                    >
                      <div
                        className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
                        style={{ background: 'rgba(0,229,153,0.08)', border: '1px solid rgba(0,229,153,0.15)' }}
                      >
                        {walletLoading
                          ? <span className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: 'rgba(0,229,153,0.3)', borderTopColor: '#00E599' }} />
                          : <Wallet size={22} style={{ color: '#00E599' }} />}
                      </div>
                      {walletLoading ? (
                        <>
                          <p className="text-text-1 text-sm font-medium mb-1">Waiting for wallet</p>
                          <p className="text-text-3 text-xs">Approve the connection request</p>
                        </>
                      ) : (
                        <>
                          <p className="text-text-2 text-sm mb-6">Connect your wallet to sign in</p>
                          <Button fullWidth onClick={handleWalletConnect}>
                            <Wallet size={14} /> Connect wallet
                          </Button>
                          {walletError && (
                            <motion.p
                              initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                              className="text-danger text-xs mt-3"
                            >
                              {walletError}
                            </motion.p>
                          )}
                        </>
                      )}
                    </motion.div>
                  </AnimatePresence>
                )}
              </div>
            )}

            {/* ── OTP ── */}
            {step === 'otp' && (
              <div>
                <button
                  onClick={() => go('method', -1)}
                  className="flex items-center gap-1.5 text-text-3 hover:text-text-2 transition-colors text-sm mb-6"
                >
                  <ChevronLeft size={15} /> Back
                </button>

                <div className="text-center mb-8">
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4"
                    style={{ background: 'rgba(0,229,153,0.1)', border: '1px solid rgba(0,229,153,0.15)' }}
                  >
                    <Mail size={20} style={{ color: '#00E599' }} />
                  </div>
                  <h2 className="text-text-1 font-display font-bold text-xl mb-1">Check your inbox</h2>
                  <p className="text-text-3 text-sm">We sent a 6-digit code to</p>
                  <p className="text-text-2 text-sm font-medium mt-0.5">{email}</p>
                </div>

                <div className="mb-6">
                  <OTPInput
                    onComplete={handleOTPComplete}
                    error={otpError}
                    disabled={isVerifying}
                  />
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
