'use client'

import { PrivyProvider, createWalletCreationOnLoginPlugin } from '@privy-io/react-auth'

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProvider
      appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}
      config={{
        loginMethods: ['email', 'wallet'],
        appearance: {
          theme: 'dark',
          accentColor: '#00E599',
          showWalletLoginFirst: false,
        },
        // Auto-create an embedded (internal) wallet for every new user on login
        plugins: [
          createWalletCreationOnLoginPlugin(),
        ],
      }}
    >
      {children}
    </PrivyProvider>
  )
}
