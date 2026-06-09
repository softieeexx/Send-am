import type { Metadata, Viewport } from 'next'
import { Syne, Space_Grotesk, Space_Mono } from 'next/font/google'
import { Providers } from '@/providers/Providers'
import { ThemeProvider } from '@/providers/ThemeProvider'
import './globals.css'

const syne = Syne({
  subsets: ['latin'],
  weight: ['400', '700', '800'],
  variable: '--font-display',
  display: 'swap',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
})

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'SendAM — Crypto to Naira, instantly',
  description: 'The fastest way to sell USDC for Nigerian naira. Direct to your bank account, on Arc.',
  icons: {
    icon: '/icon.svg',
    apple: '/apple-icon.svg',
    shortcut: '/icon.svg',
  },
  openGraph: {
    title: 'SendAM',
    description: 'Sell USDC. Get naira. Instantly.',
    siteName: 'SendAM',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${syne.variable} ${spaceGrotesk.variable} ${spaceMono.variable}`}>
      <head>
        {/* Prevent theme flash: resolve before first paint */}
        <script dangerouslySetInnerHTML={{ __html: `
          try {
            var s = localStorage.getItem('sendam-theme');
            if (s === 'light' || s === 'dark') {
              document.documentElement.setAttribute('data-theme', s);
            } else {
              var sys = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : null;
              var h = new Date().getHours();
              var auto = sys !== null ? sys : ((h >= 6 && h < 18) ? 'light' : 'dark');
              document.documentElement.setAttribute('data-theme', auto);
            }
          } catch(e) {}
        ` }} />
      </head>
      <body className="bg-bg antialiased">
        <ThemeProvider>
          <Providers>{children}</Providers>
        </ThemeProvider>
      </body>
    </html>
  )
}
