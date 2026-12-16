import { LegalLayout } from '@/components/landing/legal-layout'
import { JoinEezzyButton } from '@/components/landing/join-eezzy-provider'
import Link from 'next/link'

export const metadata = {
  title: 'About — EezzyTrade',
  description: "Ghana's premier OTC crypto trading desk — deep liquidity, competitive rates, and a team that understands the African market.",
}

const SECTIONS = [
  {
    title: 'Who We Are',
    body: `EezzyTrade is Ghana's premier over-the-counter crypto trading desk. We exist to give individuals, businesses, and institutions access to deep crypto liquidity without slippage, delays, or inflated exchange fees — settled directly in Ghana Cedis (GHS).`,
  },
  {
    title: 'Our Mission',
    body: `The African crypto market is full of opportunity but often lacks the infrastructure to execute large trades efficiently. We bridge that gap — providing a fast, reliable, and transparent OTC desk that settles in GHS and delivers directly to your wallet. Whether you are converting GHS to USDT for international payments, stacking BTC for long-term holding, or offloading large positions into local currency, EezzyTrade has the liquidity you need.`,
  },
  {
    title: 'Transparency',
    body: `Rates are shown upfront before you commit. No hidden fees, no surprise spreads, no last-look pricing. What you see is what you pay. Every rate on our platform is set manually by our trading team and updated in real time to reflect prevailing market conditions.`,
  },
  {
    title: 'Speed',
    body: `Most orders are settled within minutes. Our desk operates seven days a week. During off-hours, any extended settlement window is clearly communicated at the point of order placement — you are never left guessing.`,
  },
  {
    title: 'Security',
    body: `All transactions are tracked end-to-end on our platform. Payment proofs are verified manually by our team before crypto is released on buy orders. On sell orders, fiat is disbursed only after on-chain confirmation of your crypto. No order is fulfilled automatically without human review.`,
  },
  {
    title: 'Local Expertise',
    body: `We understand Ghana's financial ecosystem — from MTN Mobile Money to direct bank transfers. The EezzyTrade team is made up of crypto enthusiasts, fintech operators, and local finance professionals who have experienced first-hand the friction of moving large sums through traditional retail exchanges. We launched EezzyTrade to give the Ghanaian market access to the same institutional-grade OTC execution that larger global markets take for granted.`,
  },
  {
    title: 'Contact',
    body: `For general enquiries, reach us at hello@eezzytrade.com. For disputes, contact disputes@eezzytrade.com. For governance matters, contact governance@eezzytrade.com. We are based in Accra, Ghana.`,
  },
]

export default function AboutPage() {
  return (
    <LegalLayout>
      <article className="max-w-[860px] mx-auto px-6 sm:px-10 py-24 sm:py-32">

        {/* ── HERO ── */}
        <div className="mb-20">
          <h1 className="font-bold leading-[1.08] tracking-[-0.03em] mb-6">
            <span className="block text-white text-5xl sm:text-6xl lg:text-7xl">Bulk crypto</span>
            <span className="block text-[#F5A623] text-5xl sm:text-6xl lg:text-7xl">made EEZZY.</span>
          </h1>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed max-w-lg mb-8">
            We have the liquidity you need. Ghana&apos;s premier OTC desk — fast settlement, live rates, and a team that understands the African market.
          </p>
          <JoinEezzyButton className="inline-flex items-center gap-2 h-11 px-7 text-sm font-bold text-[#080808] bg-[#F5A623] rounded-full hover:bg-[#e89e1a] transition-colors shadow-lg shadow-[#F5A623]/15">
            Join Eezzy
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
            </svg>
          </JoinEezzyButton>
        </div>

        {/* ── RULE ── */}
        <div className="h-px bg-white/[0.08] mb-0" />

        {/* ── SECTIONS ── */}
        {SECTIONS.map((section, i) => (
          <div key={section.title}>
            <div className="grid grid-cols-[72px_1fr] sm:grid-cols-[100px_1fr] gap-6 sm:gap-10 py-12 sm:py-14">
              <div className="pt-0.5">
                <span className="font-bold text-sm text-[#F5A623] tabular-nums">
                  {String(i + 1).padStart(2, '0')}
                </span>
              </div>
              <div>
                <h2 className="text-white font-semibold text-lg sm:text-xl mb-4 leading-snug">
                  {section.title}
                </h2>
                <p className="text-muted-foreground text-sm sm:text-[15px] leading-[1.75]">
                  {section.body}
                </p>
              </div>
            </div>
            <div className="h-px bg-white/[0.06]" />
          </div>
        ))}

      </article>
    </LegalLayout>
  )
}
