import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Preloader } from '@/components/preloader'
import { ThemeProvider } from '@/components/theme-provider'

export const metadata: Metadata = {
  title: 'EezzyTrade — Join the Waitlist',
  description:
    'EezzyTrade is a manual OTC crypto desk. Join the waitlist for early access when we launch.',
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
    <html lang="en" className="dark" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@300;400;500;600;700&display=swap"
        />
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
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
