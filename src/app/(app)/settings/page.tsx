'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Plus, Trash2, Check, Landmark, User, Bell, Shield, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { MOCK_BANK_ACCOUNTS, MOCK_WALLET_ADDRESS, truncateAddress } from '@/lib/utils'

type Tab = 'profile' | 'banks' | 'notifications' | 'security'

const tabs: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: 'profile',       label: 'Profile',       icon: User },
  { key: 'banks',         label: 'Bank accounts', icon: Landmark },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'security',      label: 'Security',      icon: Shield },
]

function SectionCard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-2xl p-6"
      style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.05)' }}
    >
      {children}
    </div>
  )
}

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>('profile')
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="px-6 py-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <p className="font-mono text-[10px] tracking-[0.2em] text-text-3 uppercase mb-1">Settings</p>
        <h1 className="font-display font-bold text-2xl text-text-1">Account settings</h1>
      </div>

      <div className="flex gap-6">
        {/* Sidebar tabs */}
        <div className="hidden md:flex flex-col gap-0.5 w-48 flex-shrink-0">
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-left transition-colors duration-150"
              style={{
                background: tab === key ? '#141428' : 'transparent',
                color: tab === key ? '#EEEEEF' : '#6C6C74',
              }}
            >
              <Icon size={15} style={{ color: tab === key ? '#00E599' : undefined }} />
              {label}
            </button>
          ))}
        </div>

        {/* Mobile tabs */}
        <div className="md:hidden flex gap-1 mb-6 p-1 rounded-xl w-full overflow-x-auto"
             style={{ background: '#0C0C1E', border: '1px solid rgba(255,255,255,0.05)' }}>
          {tabs.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs whitespace-nowrap transition-colors flex-shrink-0"
              style={{
                background: tab === key ? '#141428' : 'transparent',
                color: tab === key ? '#EEEEEF' : '#6C6C74',
              }}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <AnimatePresence mode="wait">
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
            >
              {tab === 'profile' && (
                <div className="space-y-5">
                  <SectionCard>
                    <h2 className="text-text-1 font-semibold mb-5">Personal information</h2>
                    <div className="space-y-4">
                      <Input label="Full legal name" defaultValue="Adewale James Smith" />
                      <Input label="Email" type="email" defaultValue="adewale@example.com" />
                      <Input label="Phone" type="tel" defaultValue="+234 812 345 6789" />
                      <div>
                        <label className="block text-xs font-mono tracking-[0.12em] text-text-3 uppercase mb-2">Country</label>
                        <div
                          className="flex items-center justify-between px-3.5 py-3 rounded-xl text-sm"
                          style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.05)' }}
                        >
                          <span className="text-text-1 flex items-center gap-2"><span>🇳🇬</span> Nigeria</span>
                        </div>
                      </div>
                      <Button onClick={handleSave}>
                        {saved ? <><Check size={14} /> Saved</> : 'Save changes'}
                      </Button>
                    </div>
                  </SectionCard>

                  <SectionCard>
                    <h2 className="text-text-1 font-semibold mb-2">Arc wallet</h2>
                    <p className="text-text-3 text-sm mb-4">Your internal SendAM wallet on Arc.</p>
                    <div
                      className="px-4 py-3 rounded-xl"
                      style={{ background: '#141428', border: '1px solid rgba(0,229,153,0.12)' }}
                    >
                      <p className="font-mono text-[9px] tracking-widest text-text-3 uppercase mb-1">Address</p>
                      <p className="font-mono text-xs text-accent break-all">{MOCK_WALLET_ADDRESS}</p>
                    </div>
                  </SectionCard>
                </div>
              )}

              {tab === 'banks' && (
                <div className="space-y-4">
                  <SectionCard>
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="text-text-1 font-semibold">Bank accounts</h2>
                      <Button size="sm" variant="secondary">
                        <Plus size={13} /> Add account
                      </Button>
                    </div>
                    <div className="space-y-3">
                      {MOCK_BANK_ACCOUNTS.map(account => (
                        <div
                          key={account.id}
                          className="flex items-center gap-4 p-4 rounded-xl"
                          style={{ background: '#141428', border: '1px solid rgba(255,255,255,0.05)' }}
                        >
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                            style={{ background: 'rgba(255,255,255,0.04)' }}
                          >
                            <Landmark size={16} className="text-text-3" />
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="text-text-1 text-sm font-medium">{account.bankName}</p>
                              {account.isPrimary && (
                                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded"
                                      style={{ background: 'rgba(0,229,153,0.1)', color: '#00E599' }}>
                                  Primary
                                </span>
                              )}
                            </div>
                            <p className="text-text-3 text-xs font-mono mt-0.5">•••• {account.accountNumber.slice(-4)}</p>
                            <p className="text-text-2 text-xs">{account.accountName}</p>
                          </div>
                          <button className="text-text-3 hover:text-danger transition-colors p-1.5 rounded-lg hover:bg-danger/10">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </SectionCard>
                </div>
              )}

              {tab === 'notifications' && (
                <SectionCard>
                  <h2 className="text-text-1 font-semibold mb-5">Notifications</h2>
                  <div className="space-y-4">
                    {[
                      { label: 'Trade confirmed', desc: 'When your sell order is confirmed on-chain' },
                      { label: 'Payout sent', desc: 'When NGN transfer is initiated to your bank' },
                      { label: 'Payout complete', desc: 'When NGN lands in your bank account' },
                      { label: 'Rate alerts', desc: 'When USDC/NGN rate moves significantly' },
                    ].map(({ label, desc }, i) => (
                      <div key={label} className="flex items-center justify-between py-3"
                           style={{ borderBottom: i < 3 ? '1px solid rgba(255,255,255,0.04)' : 'none' }}>
                        <div>
                          <p className="text-text-1 text-sm font-medium">{label}</p>
                          <p className="text-text-3 text-xs mt-0.5">{desc}</p>
                        </div>
                        <div
                          className="w-10 h-5 rounded-full cursor-pointer transition-colors relative flex-shrink-0"
                          style={{ background: i < 3 ? '#00E599' : 'rgba(255,255,255,0.1)' }}
                        >
                          <div
                            className="absolute top-0.5 w-4 h-4 rounded-full bg-bg transition-all duration-200"
                            style={{ left: i < 3 ? '22px' : '2px' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              )}

              {tab === 'security' && (
                <div className="space-y-4">
                  <SectionCard>
                    <h2 className="text-text-1 font-semibold mb-5">Security</h2>
                    <div className="space-y-1">
                      {[
                        { label: 'Change password', icon: ChevronRight },
                        { label: 'Two-factor authentication', icon: ChevronRight },
                        { label: 'Active sessions', icon: ChevronRight },
                      ].map(({ label, icon: Icon }) => (
                        <button
                          key={label}
                          className="w-full flex items-center justify-between px-4 py-3.5 rounded-xl hover:bg-elevated transition-colors text-left"
                        >
                          <span className="text-text-1 text-sm">{label}</span>
                          <Icon size={14} className="text-text-3" />
                        </button>
                      ))}
                    </div>
                  </SectionCard>

                  <SectionCard>
                    <h2 className="text-text-1 font-semibold mb-2 text-danger">Danger zone</h2>
                    <p className="text-text-3 text-sm mb-4">Permanently delete your account and all associated data.</p>
                    <Button variant="danger" size="sm">Delete account</Button>
                  </SectionCard>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
