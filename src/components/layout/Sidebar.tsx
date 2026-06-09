'use client'

import { motion, AnimatePresence } from 'framer-motion'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LayoutDashboard, ArrowDownUp, History, Settings, LogOut, Copy, Check, X, Sun, Moon, BarChart2 } from 'lucide-react'
import { useState, useEffect } from 'react'
import { usePrivy, useWallets } from '@privy-io/react-auth'
import { Logo } from '@/components/Logo'
import { truncateAddress } from '@/lib/utils'
import { cacheGet, cacheSet, cacheDel, blobToDataUrl } from '@/lib/cache'
import { useTheme } from '@/providers/ThemeProvider'

const BASE_NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/sell',      label: 'Send',      icon: ArrowDownUp },
  { href: '/history',   label: 'History',   icon: History },
  { href: '/settings',  label: 'Settings',  icon: Settings },
]

const ADMIN_NAV = { href: '/analytics', label: 'Analytics', icon: BarChart2 }

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = usePrivy()
  const { wallets } = useWallets()
  const [copied, setCopied] = useState(false)
  const [displayName, setDisplayName] = useState('')
  const [avatarSrc, setAvatarSrc] = useState<string | null>(null)
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const { theme, toggle: toggleTheme } = useTheme()

  const embeddedWallet = wallets.find(w => w.walletClientType === 'privy')
  const walletAddress = embeddedWallet?.address ?? ''
  const userEmail = user?.email?.address ?? ''

  const nav = isAdmin ? [...BASE_NAV, ADMIN_NAV] : BASE_NAV

  // Keep the auth session flag in sync so the landing page can read it instantly
  useEffect(() => {
    if (user?.id) {
      cacheSet('auth:session', true, 7 * 24 * 60 * 60_000) // 7 days
    }
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    const profileKey = `profile:${user.id}`
    const cached = cacheGet<{ full_name?: string }>(profileKey)
    if (cached?.full_name) setDisplayName(cached.full_name)
    fetch(`/api/profile?userId=${encodeURIComponent(user.id)}`)
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.full_name) {
          setDisplayName(data.full_name)
          cacheSet(profileKey, data, 5 * 60_000)
        }
      })
      .catch(() => {})
  }, [user?.id])

  useEffect(() => {
    if (!user?.id) return
    const avatarKey = `avatar:${user.id}`
    const cached = cacheGet<string>(avatarKey)
    if (cached) setAvatarSrc(cached)
    fetch(`/api/avatar?userId=${encodeURIComponent(user.id)}`)
      .then(r => r.ok ? r.blob() : null)
      .then(async b => {
        if (!b) return
        const dataUrl = await blobToDataUrl(b)
        setAvatarSrc(dataUrl)
        if (dataUrl.length < 600_000) cacheSet(avatarKey, dataUrl, 30 * 60_000)
      })
      .catch(() => {})
  }, [user?.id])

  // Admin status check — runs once on mount, result is cached in component state
  useEffect(() => {
    if (!user?.id) return
    const cacheKey = `admin:${user.id}`
    const cached = cacheGet<boolean>(cacheKey)
    if (cached !== null) { setIsAdmin(cached); return }
    const params = new URLSearchParams({ userId: user.id })
    if (userEmail) params.set('email', userEmail)
    fetch(`/api/admin/check?${params}`)
      .then(r => r.json())
      .then(d => { setIsAdmin(!!d.isAdmin); cacheSet(cacheKey, !!d.isAdmin, 5 * 60_000) })
      .catch(() => {})
  }, [user?.id, userEmail])

  const name = displayName || userEmail.split('@')[0] || 'User'
  const initials = name.split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase()

  const copyAddress = () => {
    if (!walletAddress) return
    navigator.clipboard.writeText(walletAddress).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  const handleLogout = () => {
    cacheDel('auth:session')
    router.replace('/')
    logout().catch(() => {}) // fire-and-forget — redirect happens immediately
  }

  return (
    <>
      <AnimatePresence>
        {showLogoutConfirm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center px-4"
            style={{ background: 'var(--overlay-backdrop)' }}
            onClick={() => setShowLogoutConfirm(false)}
          >
            <motion.div
              initial={{ scale: 0.96, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 40 }}
              className="w-full max-w-xs rounded-2xl p-6"
              style={{ background: 'var(--color-surface)', border: '1px solid var(--border-default)' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-text-1 font-display font-bold">Sign out?</h3>
                <button onClick={() => setShowLogoutConfirm(false)} className="text-text-3 hover:text-text-2 transition-colors">
                  <X size={16} />
                </button>
              </div>
              <p className="text-text-3 text-sm mb-6">
                You will be returned to the landing page. Your wallet and funds are safe.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowLogoutConfirm(false)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium text-text-2 transition-colors hover:text-text-1"
                  style={{ background: 'var(--color-elevated)', border: '1px solid var(--border-subtle)' }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleLogout}
                  className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-all hover:scale-95 active:scale-90"
                  style={{ background: 'var(--danger-dim)', border: '1px solid var(--danger-border)', color: 'var(--color-danger)' }}
                >
                  Sign out
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <aside
        className="hidden md:flex flex-col w-60 flex-shrink-0 h-screen sticky top-0"
        style={{ background: 'var(--color-sidebar)', borderRight: '1px solid var(--border-subtle)' }}
      >
        <div className="px-5 py-5 border-b border-[var(--border-subtle)] flex items-center justify-between">
          <Logo size="md" href="/dashboard" />
          <button
            onClick={toggleTheme}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-text-3 hover:text-text-1 hover:bg-surface transition-colors"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {nav.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
            return (
              <Link key={href} href={href}>
                <div
                  className={[
                    'relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors duration-150',
                    active ? 'text-text-1 bg-elevated' : 'text-text-3 hover:text-text-2 hover:bg-surface',
                  ].join(' ')}
                >
                  {active && (
                    <motion.div
                      layoutId="sidebar-indicator"
                      className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r"
                      style={{ background: 'var(--color-accent)' }}
                      transition={{ type: 'spring', stiffness: 450, damping: 38 }}
                    />
                  )}
                  <Icon size={16} style={{ color: active ? 'var(--color-accent)' : undefined }} className="flex-shrink-0" />
                  {label}
                </div>
              </Link>
            )
          })}
        </nav>

        <div className="px-3 py-4 border-t border-[var(--border-subtle)] space-y-3">
          {walletAddress && (
            <button
              onClick={copyAddress}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-colors hover:bg-surface group"
            >
              <div className="text-left">
                <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-0.5">Wallet</p>
                <p className="font-mono text-xs text-text-2">{truncateAddress(walletAddress)}</p>
              </div>
              <div className="text-text-3 group-hover:text-text-2 transition-colors">
                {copied ? <Check size={13} style={{ color: 'var(--color-accent)' }} /> : <Copy size={13} />}
              </div>
            </button>
          )}

          <div
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-surface transition-colors cursor-pointer group"
            onClick={() => setShowLogoutConfirm(true)}
            role="button"
            tabIndex={0}
            onKeyDown={e => e.key === 'Enter' && setShowLogoutConfirm(true)}
          >
            <div
              className="w-8 h-8 rounded-full flex-shrink-0 overflow-hidden"
              style={{ background: 'var(--accent-dim)' }}
            >
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatarSrc} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                <span className="w-full h-full flex items-center justify-center text-xs font-bold" style={{ color: 'var(--color-accent)' }}>
                  {initials}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-text-1 text-sm font-medium truncate">{name}</p>
              <p className="text-text-3 text-xs truncate">{userEmail}</p>
            </div>
            <LogOut size={13} className="text-text-3 group-hover:text-danger flex-shrink-0 transition-colors" />
          </div>
        </div>
      </aside>
    </>
  )
}

export function MobileNav() {
  const pathname = usePathname()
  const { theme, toggle: toggleTheme } = useTheme()
  const { user } = usePrivy()
  const [isAdmin, setIsAdmin] = useState(false)
  const userEmail = user?.email?.address ?? ''

  useEffect(() => {
    if (!user?.id) return
    const cacheKey = `admin:${user.id}`
    const cached = cacheGet<boolean>(cacheKey)
    if (cached !== null) { setIsAdmin(cached); return }
    const params = new URLSearchParams({ userId: user.id })
    if (userEmail) params.set('email', userEmail)
    fetch(`/api/admin/check?${params}`)
      .then(r => r.json())
      .then(d => { setIsAdmin(!!d.isAdmin); cacheSet(cacheKey, !!d.isAdmin, 5 * 60_000) })
      .catch(() => {})
  }, [user?.id, userEmail])

  const mobileNav = isAdmin ? [...BASE_NAV, ADMIN_NAV] : BASE_NAV

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 flex"
      style={{
        background: 'var(--color-sidebar)',
        backdropFilter: 'blur(20px)',
        borderTop: '1px solid var(--border-subtle)',
      }}
    >
      {mobileNav.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
        return (
          <Link key={href} href={href} className="flex-1">
            <div className="flex flex-col items-center gap-1 py-3">
              <Icon size={18} style={{ color: active ? 'var(--color-accent)' : 'var(--color-text-3)' }} />
              <span
                className="font-mono text-[9px] tracking-wider uppercase"
                style={{ color: active ? 'var(--color-accent)' : 'var(--color-text-3)' }}
              >
                {label}
              </span>
            </div>
          </Link>
        )
      })}
      <button
        onClick={toggleTheme}
        className="flex-1 flex flex-col items-center gap-1 py-3"
        aria-label="Toggle theme"
      >
        {theme === 'dark'
          ? <Sun size={18} style={{ color: 'var(--color-text-3)' }} />
          : <Moon size={18} style={{ color: 'var(--color-text-3)' }} />}
        <span className="font-mono text-[9px] tracking-wider uppercase" style={{ color: 'var(--color-text-3)' }}>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </span>
      </button>
    </nav>
  )
}
