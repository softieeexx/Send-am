'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Fingerprint, X, Check, Loader2, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

interface Props {
  userId: string
  onClose: () => void
  onRegistered: (passkey: { id: string; device_name: string }) => void
  /** When shown as a dashboard popup, wire up the dismiss/don't-remind action */
  onDismiss?: () => void
  isPopup?: boolean
}

type Step = 'prompt' | 'naming' | 'registering' | 'done' | 'error'

export function PasskeySetupModal({ userId, onClose, onRegistered, onDismiss, isPopup }: Props) {
  const [step, setStep]         = useState<Step>('prompt')
  const [deviceName, setDeviceName] = useState('')
  const [error, setError]       = useState('')

  const register = async () => {
    setStep('registering')
    setError('')
    try {
      const { startRegistration } = await import('@simplewebauthn/browser')

      // 1. Get options
      const optRes = await fetch('/api/passkeys/register/options', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, deviceName: deviceName.trim() || 'Passkey' }),
      })
      if (!optRes.ok) throw new Error('Could not start registration')
      const { options, deviceName: name } = await optRes.json()

      // 2. Browser WebAuthn prompt
      const attResp = await startRegistration({ optionsJSON: options })

      // 3. Verify with server
      const verRes = await fetch('/api/passkeys/register/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, response: attResp, deviceName: name, challenge: options.challenge }),
      })
      if (!verRes.ok) {
        const { error: e } = await verRes.json().catch(() => ({}))
        throw new Error(e || 'Registration failed')
      }
      const { passkey } = await verRes.json()
      setStep('done')
      onRegistered(passkey)
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : ''
      if (msg.includes('cancelled') || msg.includes('NotAllowedError') || msg === 'AbortError') {
        setStep('prompt')
        return
      }
      setError(msg || 'Passkey setup failed. Please try again.')
      setStep('error')
    }
  }

  const handleDismiss = async () => {
    await fetch('/api/passkeys/dismiss', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    }).catch(() => {})
    onDismiss?.()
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
        className="w-full max-w-sm rounded-2xl p-6"
        style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
      >
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <Fingerprint size={18} style={{ color: 'var(--color-accent)' }} />
            <h3 className="text-text-1 font-semibold">
              {isPopup ? 'Secure your account' : 'Add a passkey'}
            </h3>
          </div>
          <button onClick={onClose} className="text-text-3 hover:text-text-2 transition-colors">
            <X size={16} />
          </button>
        </div>

        <AnimatePresence mode="wait">
          {step === 'prompt' && (
            <motion.div key="prompt" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div
                className="rounded-xl p-4 mb-5 flex items-start gap-3"
                style={{ background: 'var(--accent-dim)', border: '1px solid var(--accent-border)' }}
              >
                <Fingerprint size={20} className="flex-shrink-0 mt-0.5" style={{ color: 'var(--color-accent)' }} />
                <div>
                  <p className="text-text-1 text-sm font-medium mb-1">Sign in with your fingerprint or face</p>
                  <p className="text-text-3 text-xs leading-relaxed">
                    Passkeys let you log in and verify transactions without typing a code — just a touch or glance.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 mb-5">
                {[
                  'Faster login — no OTP required',
                  'Required for transaction verification (optional)',
                  'Stored on your device, not our servers',
                ].map(t => (
                  <div key={t} className="flex items-center gap-2.5">
                    <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0"
                         style={{ background: 'var(--color-accent)' }}>
                      <Check size={10} style={{ color: 'var(--color-bg)' }} />
                    </div>
                    <p className="text-text-2 text-xs">{t}</p>
                  </div>
                ))}
              </div>

              <Button fullWidth onClick={() => setStep('naming')}>
                Set up passkey <ChevronRight size={14} />
              </Button>

              {isPopup && (
                <button
                  onClick={handleDismiss}
                  className="w-full text-center text-text-3 hover:text-text-2 text-xs mt-3 transition-colors"
                >
                  Don't remind me again
                </button>
              )}
              {!isPopup && (
                <Button variant="secondary" fullWidth className="mt-2" onClick={onClose}>
                  Cancel
                </Button>
              )}
            </motion.div>
          )}

          {step === 'naming' && (
            <motion.div key="naming" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-text-3 text-sm mb-5">
                Give this passkey a name so you can identify it later (e.g. "iPhone" or "MacBook").
              </p>
              <Input
                label="Device name (optional)"
                placeholder="My iPhone"
                value={deviceName}
                onChange={e => setDeviceName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && register()}
                autoFocus
              />
              <div className="flex gap-3 mt-5">
                <Button variant="secondary" className="flex-1" onClick={() => setStep('prompt')}>Back</Button>
                <Button className="flex-1" onClick={register}>
                  Create passkey
                </Button>
              </div>
            </motion.div>
          )}

          {step === 'registering' && (
            <motion.div key="registering" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center justify-center py-8 gap-3">
              <Loader2 size={28} className="animate-spin" style={{ color: 'var(--color-accent)' }} />
              <p className="text-text-2 text-sm text-center">
                Follow the prompt on your device to register your passkey…
              </p>
            </motion.div>
          )}

          {step === 'done' && (
            <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="flex flex-col items-center py-6 gap-4">
              <div className="w-14 h-14 rounded-full flex items-center justify-center"
                   style={{ background: 'var(--accent-dim)' }}>
                <Check size={24} style={{ color: 'var(--color-accent)' }} />
              </div>
              <div className="text-center">
                <p className="text-text-1 font-semibold mb-1">Passkey added</p>
                <p className="text-text-3 text-sm">You can now use it to log in and verify transactions.</p>
              </div>
              <Button fullWidth onClick={onClose}>Done</Button>
            </motion.div>
          )}

          {step === 'error' && (
            <motion.div key="error" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <p className="text-danger text-sm mb-5 text-center">{error}</p>
              <div className="flex gap-3">
                <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
                <Button className="flex-1" onClick={() => setStep('naming')}>Try again</Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}
