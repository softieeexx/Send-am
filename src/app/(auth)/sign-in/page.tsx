'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { Mail, Wallet, ArrowRight, ChevronLeft, RotateCcw, Check, Copy } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { OTPInput } from '@/components/ui/OTPInput'
import { truncateAddress } from '@/lib/utils'

type Step = 'method' | 'otp'
type WalletState = 'idle' | 'requesting' | 'connected'

const RESEND_SECONDS = 60
const MOCK_OTP = '123456'
const MOCK_ARC_ADDRESS = '0x4a3bc72d1f9e8a5bc6d7f2d1e9a0b3c4d5e6f7a8'

const slide = {
  enter: (d: number) => ({ x: d > 0 ? 48 : -48, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit:  (d: number) => ({ x: d > 0 ? -48 : 48, opacity: 0 }),
}
const SPRING = { type: 'spring' as const, stiffness: 420, damping: 42 }

export default function SignInPage() {
  const [step, setStep]           = useState<Step>('method')
  const [direction, setDirection] = useState(1)
  const [tab, setTab]             = useState<'email' | 'wallet'>('email')
  const [email, setEmail]         = useState('')
  const [otpError, setOtpError]   = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [countdown, setCountdown] = useState(RESEND_SECONDS)
  const [walletState, setWalletState] = useState<WalletState>('idle')
  const [walletAddress, setWalletAddress] = useState('')
  const [copied, setCopied]       = useState(false)
  const [signingIn, setSigningIn] = useState(false)

  useEffect(() => {
    if (step !== 'otp') return
    setCountdown(RESEND_SECONDS)
    const t = setInterval(() => setCountdown(s => (s <= 1 ? 0 : s - 1)), 1000)
    return () => clearInterval(t)
  }, [step])

  const go = (next: Step, dir = 1) => { setDirection(dir); setStep(next) }

  const handleOTPComplete = (otp: string) => {
    setOtpError(false); setVerifying(true)
    setTimeout(() => {
      if (otp === MOCK_OTP) { window.location.href = '/dashboard' }
      else { setOtpError(true); setVerifying(false) }
    }, 900)
  }

  // Simulate Arc wallet connect: request → user approves → get address
  const connectWallet = () => {
    setWalletState('requesting')
    setTimeout(() => {
      setWalletAddress(MOCK_ARC_ADDRESS)
      setWalletState('connected')
    }, 1600)
  }

  const copyAddress = () => {
    navigator.clipboard.writeText(walletAddress).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const walletSignIn = () => {
    setSigningIn(true)
    setTimeout(() => { window.location.href = '/dashboard' }, 1100)
  }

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

            {step === 'method' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Welcome back</h1>
                <p className="text-text-3 text-sm mb-7">Choose how to sign in</p>

                <div className="flex gap-1 p-1 bg-bg rounded-xl mb-6 border border-[rgba(255,255,255,0.05)]">
                  {(['email', 'wallet'] as const).map(t => (
                    <button
                      key={t}
                      onClick={() => { setTab(t); setWalletState('idle'); setWalletAddress('') }}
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
                      onKeyDown={e => e.key === 'Enter' && email.trim() && go('otp')}
                      autoFocus
                    />
                    <Button fullWidth disabled={!email.trim()} onClick={() => go('otp')}>
                      Send OTP <ArrowRight size={14} />
                    </Button>
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    {walletState === 'idle' && (
                      <motion.div
                        key="idle"
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="text-center py-2"
                      >
                        <div
                          className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
                          style={{ background: 'rgba(0,229,153,0.08)', border: '1px solid rgba(0,229,153,0.15)' }}
                        >
                          <Wallet size={22} style={{ color: '#00E599' }} />
                        </div>
                        <p className="text-text-2 text-sm mb-6">
                          Connect your Arc wallet to sign in to your account
                        </p>
                        <Button fullWidth onClick={connectWallet}>
                          <Wallet size={14} /> Connect Arc wallet
                        </Button>
                      </motion.div>
                    )}

                    {walletState === 'requesting' && (
                      <motion.div
                        key="requesting"
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="text-center py-6"
                      >
                        <div className="relative w-14 h-14 mx-auto mb-5">
                          <div
                            className="absolute inset-0 rounded-2xl"
                            style={{ background: 'rgba(0,229,153,0.08)', border: '1px solid rgba(0,229,153,0.15)' }}
                          />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="w-5 h-5 border-2 rounded-full animate-spin"
                                  style={{ borderColor: 'rgba(0,229,153,0.3)', borderTopColor: '#00E599' }} />
                          </div>
                        </div>
                        <p className="text-text-1 text-sm font-medium mb-1">Waiting for wallet</p>
                        <p className="text-text-3 text-xs">Approve the connection in your Arc wallet</p>
                      </motion.div>
                    )}

                    {walletState === 'connected' && (
                      <motion.div
                        key="connected"
                        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, ease: 'easeOut' }}
                        className="space-y-4"
                      >
                        {/* Connected confirmation */}
                        <div
                          className="flex items-center gap-3 p-4 rounded-xl"
                          style={{ background: 'rgba(0,229,153,0.06)', border: '1px solid rgba(0,229,153,0.2)' }}
                        >
                          <div
                            className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                            style={{ background: '#00E599' }}
                          >
                            <Check size={14} style={{ color: '#060612' }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[10px] font-mono tracking-widest text-text-3 uppercase mb-0.5">Connected</p>
                            <p className="font-mono text-xs text-accent truncate">
                              {truncateAddress(walletAddress, 10)}
                            </p>
                          </div>
                          <button onClick={copyAddress} className="text-text-3 hover:text-text-2 flex-shrink-0 transition-colors">
                            {copied ? <Check size={13} style={{ color: '#00E599' }} /> : <Copy size={13} />}
                          </button>
                        </div>

                        <Button fullWidth onClick={walletSignIn} disabled={signingIn}>
                          {signingIn
                            ? <span className="flex items-center gap-2"><span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" /> Signing in</span>
                            : <>Sign in <ArrowRight size={14} /></>}
                        </Button>

                        <button
                          onClick={() => { setWalletState('idle'); setWalletAddress('') }}
                          className="w-full text-center text-xs text-text-3 hover:text-text-2 transition-colors py-1"
                        >
                          Use a different wallet
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                )}
              </div>
            )}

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
                  <OTPInput onComplete={handleOTPComplete} error={otpError} disabled={verifying} />
                  {otpError && (
                    <motion.p
                      initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                      className="text-center text-danger text-xs mt-3"
                    >
                      Incorrect code. Try again.
                    </motion.p>
                  )}
                  {verifying && (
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
                      onClick={() => setCountdown(RESEND_SECONDS)}
                      className="flex items-center gap-1.5 text-accent text-xs mx-auto hover:opacity-75 transition-opacity"
                    >
                      <RotateCcw size={11} /> Resend OTP
                    </button>
                  )}
                </div>

                <p className="text-center text-text-3 text-[10px] font-mono mt-6 opacity-50">
                  demo code: 123456
                </p>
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
