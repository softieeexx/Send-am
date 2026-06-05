'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { Mail, Lock, Eye, EyeOff, Wallet, ArrowRight, User, Phone, ChevronDown, Check } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

const COUNTRIES = [{ code: 'NG', name: 'Nigeria', flag: '🇳🇬', currency: 'NGN' }]

type Step = 'account' | 'profile' | 'wallet'

const steps: Step[] = ['account', 'profile', 'wallet']
const stepLabels = { account: 'Account', profile: 'Profile', wallet: 'Wallet' }

export default function SignUpPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [step, setStep] = useState<Step>('account')
  const [direction, setDirection] = useState(1)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<'email' | 'wallet'>('email')

  const currentIdx = steps.indexOf(step)

  const goNext = () => {
    setDirection(1)
    setStep(steps[currentIdx + 1])
  }

  const goPrev = () => {
    setDirection(-1)
    setStep(steps[currentIdx - 1])
  }

  const finish = () => {
    setLoading(true)
    setTimeout(() => { window.location.href = '/dashboard' }, 1400)
  }

  const slideVariants = {
    enter: (d: number) => ({ x: d > 0 ? 50 : -50, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit:  (d: number) => ({ x: d > 0 ? -50 : 50, opacity: 0 }),
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Step indicator */}
      <div className="flex items-center justify-center gap-3 mb-8">
        {steps.map((s, i) => (
          <div key={s} className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono transition-all duration-300"
                style={{
                  background: i < currentIdx ? '#00E599' : i === currentIdx ? 'rgba(0,229,153,0.15)' : 'rgba(255,255,255,0.05)',
                  border: i === currentIdx ? '1px solid rgba(0,229,153,0.5)' : '1px solid transparent',
                  color: i < currentIdx ? '#060612' : i === currentIdx ? '#00E599' : '#6C6C74',
                }}
              >
                {i < currentIdx ? <Check size={12} /> : i + 1}
              </div>
              <span className={`text-xs font-mono ${i === currentIdx ? 'text-text-2' : 'text-text-3'}`}>
                {stepLabels[s]}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div className="w-8 h-px" style={{ background: i < currentIdx ? '#00E599' : 'rgba(255,255,255,0.08)' }} />
            )}
          </div>
        ))}
      </div>

      <div
        className="rounded-2xl overflow-hidden"
        style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.06)' }}
      >
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            className="p-6"
          >
            {step === 'account' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Create account</h1>
                <p className="text-text-3 text-sm mb-6">Sign up to start selling USDC</p>

                <div className="flex gap-1 p-1 bg-bg rounded-xl mb-6 border border-[rgba(255,255,255,0.05)]">
                  {(['email', 'wallet'] as const).map((t) => (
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
                    <Input label="Email" type="email" placeholder="you@example.com" prefix={<Mail size={14} />} />
                    <Input
                      label="Password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Min. 8 characters"
                      prefix={<Lock size={14} />}
                      suffix={
                        <button type="button" onClick={() => setShowPassword(!showPassword)} className="hover:text-text-2 transition-colors">
                          {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                        </button>
                      }
                    />
                    <Button fullWidth onClick={goNext}>
                      Continue <ArrowRight size={14} />
                    </Button>
                  </div>
                ) : (
                  <div className="text-center py-2">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
                      style={{ background: 'rgba(0,229,153,0.1)', border: '1px solid rgba(0,229,153,0.2)' }}
                    >
                      <Wallet size={22} style={{ color: '#00E599' }} />
                    </div>
                    <p className="text-text-2 text-sm mb-6">Connect your Arc wallet to create an account</p>
                    <Button fullWidth onClick={goNext}>
                      Connect wallet <Wallet size={14} />
                    </Button>
                  </div>
                )}
              </div>
            )}

            {step === 'profile' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Your profile</h1>
                <p className="text-text-3 text-sm mb-6">We need a few details for payouts</p>

                <div className="space-y-4">
                  <Input label="Full legal name" type="text" placeholder="As on your bank account" prefix={<User size={14} />} />
                  <Input label="Phone number" type="tel" placeholder="+234 8xx xxx xxxx" prefix={<Phone size={14} />} />

                  <div>
                    <label className="block text-xs font-mono tracking-[0.12em] text-text-3 uppercase mb-2">Country</label>
                    <div
                      className="flex items-center justify-between px-3.5 py-3 rounded-xl text-sm cursor-default"
                      style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.05)' }}
                    >
                      <span className="text-text-1 flex items-center gap-2">
                        <span>🇳🇬</span> Nigeria
                      </span>
                      <span className="text-text-3 text-xs font-mono">More countries soon</span>
                    </div>
                  </div>

                  <div className="flex gap-3 pt-2">
                    <Button variant="secondary" onClick={goPrev} className="flex-shrink-0">
                      Back
                    </Button>
                    <Button fullWidth onClick={goNext}>
                      Continue <ArrowRight size={14} />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {step === 'wallet' && (
              <div>
                <h1 className="text-text-1 font-display font-bold text-xl mb-1">Your wallet is ready</h1>
                <p className="text-text-3 text-sm mb-6">An Arc wallet has been generated for you</p>

                <div
                  className="rounded-xl p-4 mb-6"
                  style={{
                    background: 'radial-gradient(circle at 20% 80%, rgba(0,229,153,0.08), transparent 60%), #141428',
                    border: '1px solid rgba(0,229,153,0.15)',
                  }}
                >
                  <p className="font-mono text-[10px] tracking-widest text-text-3 mb-2">ARC WALLET ADDRESS</p>
                  <p className="font-mono text-xs text-accent break-all leading-relaxed">
                    0x4a3bc72d1f9e8a5b...c7f2d1e9
                  </p>
                  <p className="text-text-3 text-xs mt-3">
                    Send USDC to this address to fund your SendAM wallet.
                    Never share your seed phrase with anyone.
                  </p>
                </div>

                <div className="flex gap-3">
                  <Button variant="secondary" onClick={goPrev} className="flex-shrink-0">
                    Back
                  </Button>
                  <Button fullWidth onClick={finish} disabled={loading}>
                    {loading ? (
                      <span className="flex items-center gap-2">
                        <span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" />
                        Setting up
                      </span>
                    ) : (
                      <>Go to dashboard <ArrowRight size={14} /></>
                    )}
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
