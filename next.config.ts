import path from 'path'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  transpilePackages: ['@privy-io/react-auth'],
  webpack: (config) => {
    const stubPath = path.resolve('./src/stubs/optional-peer.js')
    const optionalPrivyPeers = [
      '@solana-program/memo',
      '@solana-program/system',
      '@solana-program/token',
      '@solana/kit',
      '@abstract-foundation/agw-client',
      'permissionless',
    ]
    config.resolve.alias = {
      ...config.resolve.alias,
      ...Object.fromEntries(optionalPrivyPeers.map(p => [p, stubPath])),
    }
    return config
  },
}

export default nextConfig
