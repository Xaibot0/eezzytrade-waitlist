import Image from 'next/image'
import Link from 'next/link'

export function LandingFooter() {
  return (
    <footer className="border-t border-border px-6 py-10">
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5">
          <Image src="/eezzy-logo.png" alt="EezzyTrade" width={24} height={24} />
          <span className="text-white font-semibold text-sm">EezzyTrade</span>
        </Link>
        <p className="text-muted-foreground text-xs">© {new Date().getFullYear()} EezzyTrade. All rights reserved.</p>

      </div>
    </footer>
  )
}
