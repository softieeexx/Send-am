'use client'

import { PrivyProvider, createWalletCreationOnLoginPlugin } from '@privy-io/react-auth'

const walletPlugin = createWalletCreationOnLoginPlugin({
  shouldCreateWallet: () => true,
})

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProvider
      appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}
      config={{
        loginMethods: ['email', 'wallet'],
        embeddedWallets: {
          ethereum: {
            createOnLogin: 'users-without-wallets',
          },
        },
        appearance: {
          theme: 'dark',
          accentColor: '#00E599',
          showWalletLoginFirst: false,
        },
        plugins: [walletPlugin],
      }}
    >
      {children}
    </PrivyProvider>
  )
}
