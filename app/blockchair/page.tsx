import { LegalLayout } from '@/components/landing/legal-layout'
import { JoinEezzyButton } from '@/components/landing/join-eezzy-provider'
import Link from 'next/link'

export const metadata = {
  title: 'Blockchair — EezzyTrade',
  description: 'In collaboration with Blockchair, search any transaction hash, wallet address, or block on any chain — EEZZYly.',
}

export default function BlockchairPage() {
  return (
    <LegalLayout>
      <article className="max-w-[860px] mx-auto px-6 sm:px-10 py-24 sm:py-32">

        {/* ── HERO ── */}
        <div className="mb-20">
          <p className="text-[#F5A623] text-xs font-semibold tracking-widest uppercase mb-5">In collaboration with Blockchair</p>
          <h1 className="font-bold leading-[1.08] tracking-[-0.03em] mb-6">
            <span className="block text-white text-5xl sm:text-6xl lg:text-7xl">Search any</span>
            <span className="block text-[#F5A623] text-5xl sm:text-6xl lg:text-7xl">transaction.</span>
            <span className="block text-white text-5xl sm:text-6xl lg:text-7xl">EEZZYly.</span>
          </h1>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed max-w-xl">
            Working with Blockchair, you can now search your transaction using a transaction hash, wallet address, block number, or any other identifier — across any chain or network — without ever leaving EezzyTrade.
          </p>
        </div>

        {/* ── SEARCH WIDGET ── */}
        <div className="mb-20">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 sm:p-10 space-y-6">

            {/* Blockchair branding */}
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#F5A623]/10 border border-[#F5A623]/20 flex items-center justify-center">
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-[#F5A623]" aria-hidden="true">
                  <path d="M11.5 2C6.26 2 2 6.26 2 11.5S6.26 21 11.5 21c2.38 0 4.56-.86 6.24-2.27L20.59 22 22 20.59l-2.83-2.83A9.44 9.44 0 0 0 21 11.5C21 6.26 16.74 2 11.5 2zm0 17C7.36 19 4 15.64 4 11.5S7.36 4 11.5 4 19 7.36 19 11.5 15.64 19 11.5 19z" />
                </svg>
              </div>
              <div>
                <p className="text-white text-sm font-semibold">Blockchair Explorer</p>
                <p className="text-muted-foreground text-xs">Powered by blockchair.com</p>
              </div>
            </div>

            <p className="text-muted-foreground text-sm leading-relaxed">
              Enter a transaction hash, wallet address, block number, or any identifier below. Blockchair will search across Bitcoin, Ethereum, TRON, BNB Chain, Solana, and 40+ other networks instantly.
            </p>

            {/* Search — redirects to Blockchair */}
            <form
              action="https://blockchair.com/search"
              method="get"
              target="_blank"
              rel="noopener noreferrer"
              className="flex gap-3"
            >
              <input
                type="text"
                name="q"
                placeholder="Tx hash, wallet address, block number..."
                className="flex-1 h-12 px-4 rounded-xl bg-white/[0.05] border border-white/10 text-white placeholder:text-muted-foreground/50 text-sm outline-none focus:border-[#F5A623]/50 focus:ring-1 focus:ring-[#F5A623]/30 transition-colors"
              />
              <button
                type="submit"
                className="h-12 px-6 rounded-xl bg-[#F5A623] text-[#080808] text-sm font-bold hover:bg-[#e89e1a] transition-colors shrink-0"
              >
                Search
              </button>
            </form>

            <p className="text-muted-foreground/50 text-xs">
              Searches open on Blockchair in a new tab. No account required.
            </p>
          </div>
        </div>

        {/* ── SUPPORTED CHAINS ── */}
        <div className="mb-20 space-y-6">
          <h2 className="text-white text-2xl sm:text-3xl font-bold tracking-tight">Supported networks</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Blockchair supports over 40 blockchains. Some of the most commonly used on EezzyTrade:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              'Bitcoin (BTC)',
              'Ethereum (ETH)',
              'TRON (TRC-20)',
              'BNB Chain (BEP-20)',
              'Solana (SOL)',
              'Litecoin (LTC)',
              'Bitcoin Cash (BCH)',
              'Dogecoin (DOGE)',
              'Ripple (XRP)',
              'Cardano (ADA)',
              'Polkadot (DOT)',
              'And 30+ more',
            ].map((chain) => (
              <div
                key={chain}
                className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-white/[0.03] border border-white/[0.07]"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#F5A623] shrink-0" />
                <span className="text-muted-foreground text-xs">{chain}</span>
              </div>
            ))}
          </div>
        </div>

        {/* ── HOW TO USE ── */}
        <div className="mb-20 space-y-6">
          <h2 className="text-white text-2xl sm:text-3xl font-bold tracking-tight">How to verify your trade</h2>
          <div className="space-y-4">
            {[
              {
                step: '01',
                title: 'Find your transaction hash',
                body: 'After sending crypto, your wallet will give you a transaction hash (Txid). Copy it.',
              },
              {
                step: '02',
                title: 'Paste it above',
                body: 'Enter the hash in the search box above and click Search. Blockchair will locate it across all supported networks automatically.',
              },
              {
                step: '03',
                title: 'Confirm confirmations',
                body: 'Check that the transaction is confirmed on-chain. Share the Blockchair link with EezzyTrade support if needed.',
              },
            ].map(({ step, title, body }) => (
              <div key={step} className="flex gap-5 p-5 rounded-xl border border-white/[0.07] bg-white/[0.02]">
                <span className="text-[#F5A623]/40 font-bold text-sm shrink-0 mt-0.5">{step}</span>
                <div className="space-y-1">
                  <p className="text-white text-sm font-semibold">{title}</p>
                  <p className="text-muted-foreground text-sm leading-relaxed">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── CTA ── */}
        <div className="rounded-2xl border border-[#F5A623]/20 bg-[#F5A623]/[0.04] p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <p className="text-white font-semibold">Ready to trade?</p>
            <p className="text-muted-foreground text-sm">Place a buy or sell order on EezzyTrade and verify every transaction with Blockchair.</p>
          </div>
          <JoinEezzyButton className="shrink-0 inline-flex items-center gap-2 h-11 px-7 text-sm font-bold text-[#080808] bg-[#F5A623] rounded-full hover:bg-[#e89e1a] transition-colors">
            Join Eezzy
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5 21 12m0 0-7.5 7.5M21 12H3" />
            </svg>
          </JoinEezzyButton>
        </div>

      </article>
    </LegalLayout>
  )
}
