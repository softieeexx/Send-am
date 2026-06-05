import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['@privy-io/react-auth'],
  webpack: (config) => {
    // Privy v3 uses optional peer deps that may not be installed
    config.resolve.fallback = {
      ...config.resolve.fallback,
      '@farcaster/mini-app-solana': false,
    }
    return config
  },
}

export default nextConfig
