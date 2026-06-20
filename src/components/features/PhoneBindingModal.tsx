'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Phone, ArrowRight, X, Check, Loader2, RotateCcw } from 'lucide-react'
import { useLinkWithSms, usePrivy } from '@privy-io/react-auth'
import { Button } from '@/components/ui/Button'
import { OTPInput } from '@/components/ui/OTPInput'

interface Props {
  onClose?: () => void
  onBound: () => void
  dismissible?: boolean
}

export function PhoneBindingModal({ onClose, onBound, dismissible = false }: Props) {
  const { user } = usePrivy()
  const { sendCode, linkWithCode, state } = useLinkWithSms()

  const [step, setStep] = useState<'phone' | 'otp' | 'done'>('phone')
  const [phone, setPhone] = useState('')
  const [otpError, setOtpError] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [countdownTimer, setCountdownTimer] = useState<ReturnType<typeof setInterval> | null>(null)

  const isSending = state.status === 'sending-code'
  const isVerifying = state.status === 'submitting-code'

  const startCountdown = () => {
    setCountdown(60)
    const t = setInterval(() => setCountdown(s => {
      if (s <= 1) { clearInterval(t); return 0 }
      return s - 1
    }), 1000)
    setCountdownTimer(t)
  }

  const handleSend = async () => {
    if (!phone.trim()) return
    try {
      await sendCode({ phoneNumber: phone.trim() })
      setStep('otp')
      startCountdown()
    } catch {}
  }

  const handleResend = async () => {
    if (countdownTimer) clearInterval(countdownTimer)
    await sendCode({ phoneNumber: phone.trim() })
    startCountdown()
    setOtpError(false)
  }

  const handleOTPComplete = async (code: string) => {
    setOtpError(false)
    try {
      await linkWithCode({ code })
      // Also persist phone to our DB
      if (user?.id) {
        fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id, phone: phone.trim() }),
        }).catch(() => {})
      }
      setStep('done')
      setTimeout(onBound, 900)
    } catch {
      setOtpError(true)
    }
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
        initial={{ opacity: 0, scale: 0.95, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 16 }}
        transition={{ type: 'spring', stiffness: 420, damping: 40 }}
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                 style={{ background: 'var(--accent-dim)' }}>
              <Phone size={18} style={{ color: 'var(--color-accent)' }} />
            </div>
            <div>
              <h3 className="text-text-1 font-display font-bold">Secure your account</h3>
              <p className="text-text-3 text-xs">Phone number required for transfers</p>
            </div>
          </div>
          {dismissible && onClose && (
            <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors">
              <X size={16} />
            </button>
          )}
        </div>

        <AnimatePresence mode="wait">
          {step === 'phone' && (
            <motion.div key="phone" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <p className="text-text-3 text-sm mb-5 leading-relaxed">
                Add your phone number to enable 2FA and protect your transfers.
                We'll send a one-time code to verify it.
              </p>
              <div className="mb-5">
                <label className="block font-mono text-[9px] tracking-widest text-text-3 uppercase mb-2">
                  Phone number
                </label>
                <div className="flex items-center gap-2 rounded-xl px-4 py-3 transition-colors"
                     style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-default)' }}>
                  <Phone size={14} className="text-text-3 flex-shrink-0" />
                  <input
                    type="tel"
                    placeholder="+234 8xx xxx xxxx"
                    value={phone}
                    onChange={e => setPhone(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && phone.trim() && handleSend()}
                    autoFocus
                    className="flex-1 bg-transparent text-sm text-text-1 outline-none placeholder:text-text-3"
                  />
                </div>
                <p className="text-text-3 text-xs mt-1.5">Include country code e.g. +234 for Nigeria</p>
              </div>
              <Button fullWidth onClick={handleSend} disabled={!phone.trim() || isSending}>
                {isSending
                  ? <><span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" /> Sending code</>
                  : <>Send verification code <ArrowRight size={14} /></>}
              </Button>
              {dismissible && onClose && (
                <button
                  onClick={onClose}
                  className="w-full text-center text-text-3 text-xs mt-3 hover:text-text-2 transition-colors"
                >
                  Remind me later
                </button>
              )}
            </motion.div>
          )}

          {step === 'otp' && (
            <motion.div key="otp" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
              <div className="text-center mb-6">
                <p className="text-text-3 text-sm">Code sent to</p>
                <p className="text-text-2 text-sm font-medium">{phone}</p>
              </div>
              <div className="mb-5">
                <OTPInput onComplete={handleOTPComplete} error={otpError} disabled={isVerifying} />
                {otpError && (
                  <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}
                    className="text-center text-danger text-xs mt-3">
                    Incorrect code. Try again.
                  </motion.p>
                )}
                {isVerifying && (
                  <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-center text-text-3 text-xs mt-3 flex items-center justify-center gap-2">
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
                    <RotateCcw size={11} /> Resend code
                  </button>
                )}
              </div>
              <button onClick={() => setStep('phone')} className="w-full text-center text-text-3 text-xs mt-3 hover:text-text-2 transition-colors">
                Change number
              </button>
            </motion.div>
          )}

          {step === 'done' && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center py-4 gap-3">
              <div className="w-12 h-12 rounded-full flex items-center justify-center"
                   style={{ background: 'var(--accent-dim)' }}>
                <Check size={22} style={{ color: 'var(--color-accent)' }} />
              </div>
              <p className="text-text-1 font-semibold">Phone verified</p>
              <p className="text-text-3 text-sm text-center">Your account is now protected with 2FA.</p>
              <Loader2 size={14} className="text-text-3 animate-spin mt-1" />
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}
