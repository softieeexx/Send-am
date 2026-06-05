'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import Link from 'next/link'
import { Mail, Lock, Eye, EyeOff, Wallet, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'

export default function SignInPage() {
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<'email' | 'wallet'>('email')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setTimeout(() => {
      window.location.href = '/dashboard'
    }, 1200)
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Tab switcher */}
      <div className="flex gap-1 p-1 bg-surface rounded-xl mb-8 border border-[rgba(255,255,255,0.05)]">
        {(['email', 'wallet'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={[
              'flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
              tab === t ? 'bg-elevated text-text-1 shadow-sm' : 'text-text-3 hover:text-text-2',
            ].join(' ')}
          >
            {t === 'email' ? <Mail size={14} /> : <Wallet size={14} />}
            {t === 'email' ? 'Email' : 'Wallet'}
          </button>
        ))}
      </div>

      <div
        className="p-6 rounded-2xl"
        style={{
          background: '#0C0C1E',
          border: '1px solid rgba(255,255,255,0.06)',
        }}
      >
        <h1 className="text-text-1 font-display font-bold text-xl mb-1">Welcome back</h1>
        <p className="text-text-3 text-sm mb-6">Sign in to your SendAM account</p>

        {tab === 'email' ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email"
              type="email"
              placeholder="you@example.com"
              prefix={<Mail size={14} />}
              required
            />
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••"
              prefix={<Lock size={14} />}
              suffix={
                <button type="button" onClick={() => setShowPassword(!showPassword)} className="hover:text-text-2 transition-colors">
                  {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              }
              required
            />
            <div className="text-right">
              <a href="#" className="text-xs text-text-3 hover:text-accent transition-colors">
                Forgot password?
              </a>
            </div>
            <Button type="submit" fullWidth disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" />
                  Signing in
                </span>
              ) : (
                <>Sign in <ArrowRight size={14} /></>
              )}
            </Button>
          </form>
        ) : (
          <div className="text-center py-4">
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto mb-4"
              style={{ background: 'rgba(0,229,153,0.1)', border: '1px solid rgba(0,229,153,0.2)' }}
            >
              <Wallet size={22} style={{ color: '#00E599' }} />
            </div>
            <p className="text-text-2 text-sm mb-6">Connect your Arc wallet to sign in</p>
            <Button fullWidth onClick={() => { setLoading(true); setTimeout(() => { window.location.href = '/dashboard' }, 1200) }} disabled={loading}>
              {loading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-bg/40 border-t-bg rounded-full animate-spin" />
                  Connecting
                </span>
              ) : (
                <>Connect wallet <Wallet size={14} /></>
              )}
            </Button>
          </div>
        )}
      </div>

      <p className="text-center text-sm text-text-3 mt-6">
        No account?{' '}
        <Link href="/sign-up" className="text-accent hover:opacity-80 transition-opacity font-medium">
          Create one
        </Link>
      </p>
    </motion.div>
  )
}
