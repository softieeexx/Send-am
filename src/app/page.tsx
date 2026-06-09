'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, useInView } from 'framer-motion'
import { usePrivy } from '@privy-io/react-auth'
import Link from 'next/link'
import { ArrowRight, Zap, Shield, Globe, Clock, Check } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { LogoMark } from '@/components/LogoMark'
import { AnimatedOrbs } from '@/components/AnimatedOrbs'
import { Button } from '@/components/ui/Button'
import { cacheGet, cacheDel } from '@/lib/cache'
import { useRate } from '@/lib/useRate'

// Eyebrow label pattern from the design system
function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="font-mono text-xs tracking-[0.2em] text-text-3 uppercase mb-6">{children}</p>
  )
}

// Animated section wrapper — fades + slides up on enter viewport
function Reveal({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-80px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 28 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

// Minimal browser-chrome product mockup
function ProductMockup() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 40, rotateX: 6 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ duration: 0.9, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
      style={{ perspective: '1200px' }}
    >
      <div
        className="rounded-2xl overflow-hidden"
        style={{
          border: '1px solid var(--border-default)',
          boxShadow: '0 40px 80px -20px rgba(0,0,0,0.4), 0 0 0 1px var(--border-subtle), 0 0 60px var(--accent-dim)',
        }}
      >
        {/* Browser chrome */}
        <div className="bg-[var(--color-bg)] px-4 py-3 flex items-center gap-2 border-b border-[var(--border-subtle)]">
          <div className="flex gap-1.5">
            <div className="w-2.5 h-2.5 rounded-full bg-[rgba(239,68,68,0.5)]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[rgba(245,158,11,0.5)]" />
            <div className="w-2.5 h-2.5 rounded-full bg-[rgba(16,185,129,0.5)]" />
          </div>
          <div className="flex-1 mx-3 bg-[var(--color-elevated)] rounded px-3 py-1 text-[10px] text-text-3 font-mono">
            sendAM.xyz/dashboard
          </div>
        </div>

        {/* App shell */}
        <div className="flex bg-[var(--color-bg)]">
          {/* Sidebar */}
          <div className="w-44 bg-[var(--color-bg)] border-r border-[var(--border-subtle)] p-4">
            <div className="mb-5 flex items-center gap-1.5">
              <LogoMark size={16} />
              <span className="font-display font-black text-sm">
                Send<span style={{ color: 'var(--color-accent)' }}>AM</span>
              </span>
            </div>
            <div className="space-y-0.5">
              {[
                { label: 'Dashboard', active: true },
                { label: 'Sell',      active: false },
                { label: 'History',   active: false },
                { label: 'Settings',  active: false },
              ].map(({ label, active }) => (
                <div
                  key={label}
                  className={`relative flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                    active ? 'bg-[var(--color-elevated)] text-text-1' : 'text-text-3'
                  }`}
                >
                  {active && (
                    <div className="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-r bg-accent" />
                  )}
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 p-5 space-y-4">
            {/* Wallet card */}
            <div
              className="rounded-xl p-4"
              style={{
                background: 'var(--color-elevated)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <p className="font-mono text-[9px] tracking-widest text-text-3 mb-1">USDC BALANCE</p>
              <p className="text-text-1 text-2xl font-bold tabular">1,250.00</p>
              <p className="text-text-3 text-[10px] mt-0.5">≈ ₦2,087,500 NGN</p>
              <div className="mt-3 flex gap-2">
                <div className="flex-1 bg-accent rounded-lg py-1.5 text-center text-[10px] text-bg font-semibold">
                  Sell USDC
                </div>
                <div className="flex-1 bg-[var(--color-elevated)] rounded-lg py-1.5 text-center text-[10px] text-text-2 border border-[var(--border-subtle)]">
                  Fund wallet
                </div>
              </div>
            </div>

            {/* Recent transactions */}
            <div>
              <p className="font-mono text-[9px] tracking-widest text-text-3 mb-2">RECENT</p>
              <div className="space-y-2">
                {[
                  { usdc: '500.00', ngn: '822,975', bank: 'GTBank', status: 'completed', color: 'var(--color-success)' },
                  { usdc: '200.00', ngn: '329,190', bank: 'Access Bank', status: 'processing', color: 'var(--color-accent-2)' },
                ].map((tx, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between py-2 border-b border-[var(--border-subtle)] last:border-0"
                  >
                    <div>
                      <p className="text-text-1 text-[11px] font-medium">{tx.bank} · {tx.usdc} USDC</p>
                      <p className="text-text-3 text-[10px]">₦{tx.ngn}</p>
                    </div>
                    <span
                      className="text-[9px] font-mono px-1.5 py-0.5 rounded"
                      style={{ background: `${tx.color}18`, color: tx.color }}
                    >
                      {tx.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

// "How it works" step
function Step({ n, title, body, delay }: { n: string; title: string; body: string; delay: number }) {
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, delay, ease: [0.22, 1, 0.36, 1] }}
      className="flex gap-6"
    >
      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-elevated border border-[var(--border-default)] flex items-center justify-center font-mono text-sm text-text-3">
        {n}
      </div>
      <div className="pt-1">
        <h3 className="text-text-1 font-semibold mb-1.5">{title}</h3>
        <p className="text-text-2 text-sm leading-relaxed">{body}</p>
      </div>
    </motion.div>
  )
}

// Feature card with hover glow
function FeatureCard({
  icon: Icon,
  title,
  body,
  delay,
}: {
  icon: React.ElementType
  title: string
  body: string
  delay: number
}) {
  const [hovered, setHovered] = useState(false)
  const ref = useRef(null)
  const inView = useInView(ref, { once: true, margin: '-60px' })

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 20 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="p-6 rounded-2xl border transition-colors duration-300 cursor-default"
      style={{
        background: hovered ? 'var(--color-elevated)' : 'var(--color-surface)',
        borderColor: hovered ? 'var(--accent-border)' : 'var(--border-subtle)',
        boxShadow: hovered ? '0 0 32px var(--accent-dim)' : 'none',
        transition: 'all 0.3s ease',
      }}
    >
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center mb-4"
        style={{ background: hovered ? 'var(--accent-dim)' : 'var(--border-subtle)' }}
      >
        <Icon size={18} style={{ color: hovered ? 'var(--color-accent)' : 'var(--color-text-3)' }} className="transition-colors duration-300" />
      </div>
      <h3 className="text-text-1 font-semibold mb-2">{title}</h3>
      <p className="text-text-2 text-sm leading-relaxed">{body}</p>
    </motion.div>
  )
}

export default function LandingPage() {
  const [scrolled, setScrolled] = useState(false)
  const { ready, authenticated } = usePrivy()
  const { liveRate } = useRate()
  const [liveStats, setLiveStats] = useState<{ users: number; usdcOfframped: number } | null>(null)

  // Read the cached session flag synchronously so the navbar is correct on first paint,
  // before Privy finishes its async init. Falls back to false on SSR (window undefined).
  const [cachedAuth, setCachedAuth] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return cacheGet<boolean>('auth:session') === true
  })

  // Once Privy resolves, sync: if Privy says not authenticated, drop the cache flag
  // so a logged-out user never sees a stale "Open" button.
  useEffect(() => {
    if (!ready) return
    if (!authenticated) {
      cacheDel('auth:session')
      setCachedAuth(false)
    }
  }, [ready, authenticated])

  const showOpen = cachedAuth || (ready && authenticated)

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 24)
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  useEffect(() => {
    fetch('/api/stats').then(r => r.ok ? r.json() : null).then(d => { if (d) setLiveStats(d) }).catch(() => {})
  }, [])

  return (
    <div className="relative min-h-screen bg-bg overflow-x-hidden">
      {/* Background image — varies by theme */}
      <div
        className="fixed inset-0 z-0 pointer-events-none landing-bg-img"
        style={{
          backgroundImage: 'url(/landing-bg.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
        }}
      />
      <AnimatedOrbs />

      {/* ── Navigation ── */}
      <header
        className="fixed top-0 inset-x-0 z-50 transition-all duration-300"
        style={{
          background: scrolled ? 'var(--overlay-backdrop)' : 'transparent',
          backdropFilter: scrolled ? 'blur(20px)' : 'none',
          borderBottom: scrolled ? '1px solid var(--border-subtle)' : '1px solid transparent',
        }}
      >
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Logo size="md" />
          <nav className="hidden md:flex items-center gap-8">
            <a href="#how-it-works" className="text-sm text-text-2 hover:text-text-1 transition-colors">
              How it works
            </a>
            <a href="#features" className="text-sm text-text-2 hover:text-text-1 transition-colors">
              Features
            </a>
          </nav>
          <div className="flex items-center gap-3">
            {showOpen ? (
              <Link href="/dashboard">
                <Button size="sm">
                  Open <ArrowRight size={14} />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/sign-in">
                  <Button variant="ghost" size="sm">Sign in</Button>
                </Link>
                <Link href="/sign-up">
                  <Button size="sm">
                    Get started <ArrowRight size={14} />
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ── Hero ── */}
      <section className="relative min-h-screen flex items-center pt-16 px-6">
        <div className="max-w-6xl mx-auto w-full grid md:grid-cols-[1fr_1fr] gap-16 items-center">

          {/* Left — text */}
          <div>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="font-mono text-xs tracking-[0.2em] text-text-3 uppercase mb-10"
            >
              Offramp · Nigeria · USDC → NGN
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="font-display font-black leading-[0.92] tracking-tight mb-10"
              style={{ fontSize: 'clamp(3.5rem, 8vw, 7rem)' }}
            >
              <span style={{ WebkitTextStroke: '1.5px var(--color-text-1)', color: 'transparent' }}>SEND</span>
              <br />
              <span className="text-text-1">USDC.</span>
              <br />
              <span style={{ WebkitTextStroke: '1.5px var(--color-text-1)', color: 'transparent' }}>GET</span>
              <br />
              <span style={{ color: 'var(--color-accent)' }}>NAIRA.</span>
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.25, ease: 'easeOut' }}
              className="text-text-2 text-lg leading-relaxed mb-10 max-w-sm"
            >
              The fastest way to sell USDC for Nigerian naira — direct to your bank account, on Arc.
            </motion.p>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.38, ease: 'easeOut' }}
              className="flex flex-wrap items-center gap-4"
            >
              <Link href={showOpen ? '/dashboard' : '/sign-up'}>
                <Button size="lg">
                  {showOpen ? 'Open app' : 'Create free account'} <ArrowRight size={16} />
                </Button>
              </Link>
              <a href="#how-it-works">
                <Button variant="ghost" size="lg">
                  See how it works
                </Button>
              </a>
            </motion.div>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.55 }}
              className="mt-10 flex items-center gap-6"
            >
              {[
                { label: 'Live rate', value: liveRate != null ? `₦${Math.round(liveRate).toLocaleString('en-NG')} / USDC` : '—' },
                { label: 'Avg. time', value: '< 10 min' },
                { label: 'Fee', value: '1.5%' },
              ].map(({ label, value }) => (
                <div key={label}>
                  <p className="font-mono text-[10px] tracking-widest text-text-3 uppercase">{label}</p>
                  <p className="text-text-1 text-sm font-semibold">{value}</p>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Right — product mockup */}
          <div className="hidden md:block">
            <ProductMockup />
          </div>
        </div>
      </section>

      {/* ── Live metrics bar ── */}
      <section className="py-10 px-6 border-t border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="flex flex-col sm:flex-row items-center justify-center gap-8 sm:gap-16"
          >
            <div className="text-center">
              <p className="font-display font-bold tabular text-3xl sm:text-4xl text-text-1 leading-none mb-1">
                {liveStats ? liveStats.users.toLocaleString() : '—'}
              </p>
              <p className="font-mono text-[10px] tracking-[0.18em] text-text-3 uppercase">Users registered</p>
            </div>
            <div className="hidden sm:block w-px h-10" style={{ background: 'var(--border-subtle)' }} />
            <div className="text-center">
              <p className="font-display font-bold tabular text-3xl sm:text-4xl leading-none mb-1" style={{ color: 'var(--color-accent)' }}>
                {liveStats ? `$${new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(liveStats.usdcOfframped)}` : '—'}
              </p>
              <p className="font-mono text-[10px] tracking-[0.18em] text-text-3 uppercase">USDC offramped</p>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="how-it-works" className="py-28 px-6 border-t border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-16 items-start">
          <Reveal>
            <Eyebrow>How it works</Eyebrow>
            <h2 className="font-display text-4xl md:text-5xl font-bold text-text-1 tracking-tight leading-tight mb-6">
              Three steps to naira.
            </h2>
            <p className="text-text-2 text-lg leading-relaxed">
              No exchange accounts. No manual wallets. No unclear rates.
              Sign up once, and every sell takes under a minute to initiate.
            </p>
          </Reveal>

          <div className="space-y-10 pt-2">
            <Step
              n="01"
              delay={0.1}
              title="Set up your account"
              body="Sign up with your email. Add your Nigerian bank account and receive your internal Arc wallet address in seconds."
            />
            <Step
              n="02"
              delay={0.2}
              title="Fund your wallet"
              body="Send USDC from any external address to your SendAM wallet. Balance updates in real time."
            />
            <Step
              n="03"
              delay={0.3}
              title="Sell and receive naira"
              body="Enter an amount, review the live rate, confirm. Your NGN lands in your bank account within minutes."
            />
          </div>
        </div>
      </section>

      {/* ── Features ── */}
      <section id="features" className="py-28 px-6 border-t border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto">
          <Reveal>
            <div className="text-center mb-16">
              <Eyebrow>Why SendAM</Eyebrow>
              <h2 className="font-display text-4xl md:text-5xl font-bold text-text-1 tracking-tight leading-tight">
                Built for Nigeria.
                <br />
                <span style={{ color: 'var(--color-accent)' }}>From the ground up.</span>
              </h2>
            </div>
          </Reveal>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            <FeatureCard
              icon={Zap}
              title="Lightning execution"
              body="Payouts typically clear within 10 minutes via Flutterwave's direct bank transfer rails."
              delay={0}
            />
            <FeatureCard
              icon={Globe}
              title="Rate transparency"
              body="Live rates updated every 60 seconds from market feeds. The rate you see is the rate you get."
              delay={0.07}
            />
            <FeatureCard
              icon={Shield}
              title="Non-custodial core"
              body="Your internal wallet runs on Arc. USDC only moves on your explicit confirmation — never automatically."
              delay={0.14}
            />
            <FeatureCard
              icon={Clock}
              title="Rate lock"
              body="Rate is locked for 3 minutes after you confirm a trade. No surprise changes mid-transaction."
              delay={0.21}
            />
            <FeatureCard
              icon={Check}
              title="Full audit trail"
              body="Every trade records the on-chain tx hash and bank payout reference. Your full history, always accessible."
              delay={0.28}
            />
            <FeatureCard
              icon={ArrowRight}
              title="Nigeria first"
              body="Built specifically for Nigerian banks and payment rails. More countries coming soon."
              delay={0.35}
            />
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="py-28 px-6 border-t border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto text-center">
          <Reveal>
            <Eyebrow>Get started</Eyebrow>
            <h2 className="font-display text-4xl md:text-6xl font-black text-text-1 tracking-tight leading-tight mb-6">
              Your USDC.
              <br />
              Your naira.
              <br />
              <span style={{ color: 'var(--color-accent)' }}>Right now.</span>
            </h2>
            <p className="text-text-2 text-lg mb-10 max-w-md mx-auto">
              Create a free account in under 2 minutes.
              No KYC friction. No hidden fees.
            </p>
            <Link href={showOpen ? '/dashboard' : '/sign-up'}>
              <Button size="lg">
                {showOpen ? 'Open app' : 'Start selling USDC'} <ArrowRight size={16} />
              </Button>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="py-10 px-6 border-t border-[var(--border-subtle)]">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="font-mono text-xs text-text-3">
            Built on Arc · Nigeria · USDC offramp
          </p>
          <div className="flex gap-6 text-xs text-text-3">
            <a href="#" className="hover:text-text-2 transition-colors">Terms</a>
            <a href="#" className="hover:text-text-2 transition-colors">Privacy</a>
            <a href="#" className="hover:text-text-2 transition-colors">Support</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
