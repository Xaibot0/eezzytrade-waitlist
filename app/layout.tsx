import type { Metadata, Viewport } from 'next'
import { Geist } from 'next/font/google'
import './globals.css'
import { Preloader } from '@/components/preloader'
import { ThemeProvider } from '@/components/theme-provider'
import { JoinEezzyProvider } from '@/components/landing/join-eezzy-provider'

const appSans = Geist({
  subsets: ['latin'],
  variable: '--font-app-sans',
  weight: ['300', '400', '500', '600', '700'],
})

export const metadata: Metadata = {
  title: 'EezzyTrade — OTC Crypto Exchange',
  description: 'Fast, secure manual OTC crypto trading. Buy and sell crypto with ease.',
  generator: 'EezzyTrade',
  icons: {
    icon: [
      { url: '/eezzy-logo.png', type: 'image/png' },
    ],
    apple: '/eezzy-logo.png',
    shortcut: '/eezzy-logo.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark light',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#080808' },
    { media: '(prefers-color-scheme: light)', color: '#f5f3ef' },
  ],
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" className={`dark ${appSans.variable}`} suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        {/* Inline script: apply correct theme class before first paint to avoid flash */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('eezzy_theme');var h=new Date().getHours();var t=s||(h>=6&&h<19?'light':'dark');document.documentElement.classList.remove('dark','light');document.documentElement.classList.add(t);}catch(e){}})();`,
          }}
        />
      </head>
      <body className="antialiased font-mono bg-background text-foreground">
        <ThemeProvider>
          <Preloader />
          <JoinEezzyProvider>{children}</JoinEezzyProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
