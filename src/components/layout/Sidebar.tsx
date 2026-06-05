'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  ArrowDownUp,
  History,
  Settings,
  LogOut,
  Copy,
  Check,
} from 'lucide-react'
import { useState } from 'react'
import { Logo } from '@/components/Logo'
import { truncateAddress, MOCK_WALLET_ADDRESS } from '@/lib/utils'

const nav = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/sell',      label: 'Sell',      icon: ArrowDownUp },
  { href: '/history',   label: 'History',   icon: History },
  { href: '/settings',  label: 'Settings',  icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()
  const [copied, setCopied] = useState(false)

  const copyAddress = () => {
    navigator.clipboard.writeText(MOCK_WALLET_ADDRESS).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <aside
      className="hidden md:flex flex-col w-60 flex-shrink-0 h-screen sticky top-0"
      style={{
        background: '#06060F',
        borderRight: '1px solid rgba(255,255,255,0.05)',
      }}
    >
      {/* Logo */}
      <div className="px-5 py-5 border-b border-[rgba(255,255,255,0.04)]">
        <Logo size="md" href="/dashboard" />
      </div>

      {/* Nav */}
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
                {/* Animated active indicator */}
                {active && (
                  <motion.div
                    layoutId="sidebar-indicator"
                    className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r"
                    style={{ background: '#00E599' }}
                    transition={{ type: 'spring', stiffness: 450, damping: 38 }}
                  />
                )}
                <Icon
                  size={16}
                  style={{ color: active ? '#00E599' : undefined }}
                  className="flex-shrink-0"
                />
                {label}
              </div>
            </Link>
          )
        })}
      </nav>

      {/* Wallet address + user */}
      <div className="px-3 py-4 border-t border-[rgba(255,255,255,0.04)] space-y-3">
        {/* Wallet chip */}
        <button
          onClick={copyAddress}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition-colors hover:bg-surface group"
        >
          <div className="text-left">
            <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-0.5">Wallet</p>
            <p className="font-mono text-xs text-text-2">{truncateAddress(MOCK_WALLET_ADDRESS)}</p>
          </div>
          <div className="text-text-3 group-hover:text-text-2 transition-colors">
            {copied ? <Check size={13} style={{ color: '#00E599' }} /> : <Copy size={13} />}
          </div>
        </button>

        {/* User row */}
        <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-surface transition-colors cursor-pointer group">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
            style={{ background: 'rgba(0,229,153,0.12)', color: '#00E599' }}
          >
            AJ
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-text-1 text-sm font-medium truncate">Adewale James</p>
            <p className="text-text-3 text-xs truncate">GTBank · ••••4521</p>
          </div>
          <LogOut size={13} className="text-text-3 group-hover:text-danger flex-shrink-0 transition-colors" />
        </div>
      </div>
    </aside>
  )
}

// Mobile bottom nav
export function MobileNav() {
  const pathname = usePathname()

  return (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-40 flex"
      style={{
        background: 'rgba(6,6,15,0.95)',
        backdropFilter: 'blur(20px)',
        borderTop: '1px solid rgba(255,255,255,0.06)',
      }}
    >
      {nav.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (href !== '/dashboard' && pathname.startsWith(href))
        return (
          <Link key={href} href={href} className="flex-1">
            <div className="flex flex-col items-center gap-1 py-3">
              <Icon size={18} style={{ color: active ? '#00E599' : '#6C6C74' }} />
              <span
                className="font-mono text-[9px] tracking-wider uppercase"
                style={{ color: active ? '#00E599' : '#6C6C74' }}
              >
                {label}
              </span>
            </div>
          </Link>
        )
      })}
    </nav>
  )
}
