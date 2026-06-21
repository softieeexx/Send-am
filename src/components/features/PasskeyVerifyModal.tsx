'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Fingerprint, X, Check, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'

interface Props {
  userId: string
  /** Label shown above the fingerprint icon */
  title?: string
  description?: string
  onVerified: () => void
  onCancel: () => void
  /** Auto-trigger the prompt on mount */
  autoStart?: boolean
}

type Step = 'idle' | 'prompting' | 'done' | 'error'

export function PasskeyVerifyModal({
  userId,
  title = 'Verify with passkey',
  description = 'Confirm your identity to proceed.',
  onVerified,
  onCancel,
  autoStart = true,
}: Props) {
  const [step, setStep] = useState<Step>('idle')
  const [error, setError] = useState('')

  const verify = async () => {
    setStep('prompting')
    setError('')
    try {
      const { startAuthentication } = await import('@simplewebauthn/browser')

      const optRes = await fetch('/api/passkeys/authenticate/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      })
      if (!optRes.ok) throw new Error('Could not start passkey verification')
      const { options } = await optRes.json()

      const authResp = await startAuthentication({ optionsJSON: options })

      const verRes = await fetch('/api/passkeys/authenticate/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ response: authResp, challenge: options.challenge }),
      })
      if (!verRes.ok) throw new Error('Passkey verification failed')

      setStep('done')
      setTimeout(onVerified, 600)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : ''
      if (msg.includes('cancelled') || msg.includes('NotAllowedError') || msg === 'AbortError') {
        setStep('idle')
        return
      }
      setError(msg || 'Verification failed. Try again.')
      setStep('error')
    }
  }

  useEffect(() => {
    if (autoStart) verify()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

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
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-text-1 font-semibold">{title}</h3>
          <button onClick={onCancel} className="text-text-3 hover:text-text-2 transition-colors">
            <X size={16} />
          </button>
        </div>

        <AnimatePresence mode="wait">
          {(step === 'idle' || step === 'prompting') && (
            <motion.div key="verify" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center py-4 gap-4">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-border)' }}
                onClick={step === 'idle' ? verify : undefined}
              >
                {step === 'prompting'
                  ? <Loader2 size={28} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
                  : <Fingerprint size={28} style={{ color: 'var(--color-accent)' }} />
                }
              </div>
              <div className="text-center">
                <p className="text-text-2 text-sm mb-1">
                  {step === 'prompting' ? 'Waiting for your device…' : description}
                </p>
                {step === 'idle' && (
                  <p className="text-text-3 text-xs">Tap the icon above or use your device biometrics</p>
                )}
              </div>
              {step === 'idle' && (
                <div className="flex gap-3 w-full">
                  <Button variant="secondary" className="flex-1" onClick={onCancel}>Cancel</Button>
                  <Button className="flex-1" onClick={verify}>Verify</Button>
                </div>
              )}
            </motion.div>
          )}

          {step === 'done' && (
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center py-4 gap-4">
              <div className="w-16 h-16 rounded-full flex items-center justify-center"
                   style={{ background: 'var(--accent-dim)' }}>
                <Check size={28} style={{ color: 'var(--color-accent)' }} />
              </div>
              <p className="text-text-1 font-semibold">Verified</p>
            </motion.div>
          )}

          {step === 'error' && (
            <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center py-4 gap-4">
              <p className="text-danger text-sm text-center">{error}</p>
              <div className="flex gap-3 w-full">
                <Button variant="secondary" className="flex-1" onClick={onCancel}>Cancel</Button>
                <Button className="flex-1" onClick={verify}>Try again</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}
