import { LegalLayout } from '@/components/landing/legal-layout'

export const metadata = {
  title: 'Corporate Governance — EezzyTrade',
  description: 'The principles, oversight structures, and ethical standards that guide EezzyTrade and how we operate our OTC desk.',
}

const EFFECTIVE_DATE = 'July 20, 2026'

const SECTIONS = [
  {
    title: 'Our Commitment',
    body: `EezzyTrade is committed to maintaining the highest standards of corporate governance across all operations. Good governance is fundamental to protecting our customers, business partners, and the communities we serve. We strive to conduct business responsibly through ethical leadership, accountability, transparency, compliance, and sustainable decision-making.`,
  },
  {
    title: 'Governance Framework',
    body: `Our governance framework establishes clear reporting lines, oversight responsibilities, delegated authority, internal controls, and accountability mechanisms. Policies are reviewed periodically to ensure they remain aligned with business objectives, regulatory requirements, and internationally recognised governance practices.`,
  },
  {
    title: 'OTC Desk Operations',
    body: `EezzyTrade operates as a principal-model OTC desk, trading directly against client orders using our own liquidity. All buy orders require payment proof before settlement. Sell orders are settled only after on-chain confirmation. Rates are set manually by our trading team based on prevailing market conditions and are updated in real time on the platform. No order is fulfilled automatically without human verification.`,
  },
  {
    title: 'Compliance & AML',
    body: `EezzyTrade is committed to operating in compliance with applicable Ghanaian laws and regulations, including guidance from the Bank of Ghana and the Financial Intelligence Centre (FIC) on anti-money laundering (AML) and counter-terrorism financing (CTF). We monitor transactions for unusual patterns, reserve the right to request identity verification for high-value orders, and will refuse or report any transaction linked to illegal activity.`,
  },
  {
    title: 'Risk Management',
    body: `We manage market risk by limiting open position durations and updating rates frequently. Counterparty risk is eliminated by requiring payment proof before crypto release on buy orders and confirming on-chain receipt before fiat disbursement on sell orders. Fraud risk is addressed through manual payment proof verification and wallet screening. Operational risk is managed through redundant infrastructure and least-privilege access controls.`,
  },
  {
    title: 'Dispute Resolution',
    body: `Disputes relating to an order should first be raised through the in-platform order chat, where our team will review the evidence. Most disputes are resolved within 24 hours. Unresolved disputes may be escalated in writing to disputes@eezzytrade.com — we commit to a written response within five (5) business days. EezzyTrade's decisions are final in matters of platform access, order cancellation, and account suspension, subject to applicable law.`,
  },
  {
    title: 'Changes to this Document',
    body: `This governance document may be updated periodically to reflect changes in our operations, regulatory environment, or business structure. The effective date at the top of this page reflects the most recent revision. Continued use of the platform following any update constitutes acceptance of the revised governance terms.`,
  },
  {
    title: 'Contact',
    body: `For governance-related enquiries, contact us at governance@eezzytrade.com or write to EezzyTrade, Accra, Ghana.`,
  },
]

export default function GovernancePage() {
  return (
    <LegalLayout>
      <article className="max-w-[860px] mx-auto px-6 sm:px-10 py-24 sm:py-32">

        {/* ── HERO ── */}
        <div className="mb-20">
          <h1 className="font-bold leading-[1.08] tracking-[-0.03em] mb-6">
            <span className="block text-white text-5xl sm:text-6xl lg:text-7xl">Corporate</span>
            <span className="block text-[#F5A623] text-5xl sm:text-6xl lg:text-7xl">Governance.</span>
          </h1>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed max-w-lg mb-8">
            The principles, oversight structures, and ethical standards that guide EezzyTrade and its operations.
          </p>
          <p className="text-muted-foreground/70 text-xs tracking-[0.14em] uppercase font-medium">
            Effective Date &mdash; {EFFECTIVE_DATE}
          </p>
        </div>

        {/* ── RULE ── */}
        <div className="h-px bg-white/[0.08] mb-0" />

        {/* ── SECTIONS ── */}
        {SECTIONS.map((section, i) => (
          <div key={section.title}>
            <div className="grid grid-cols-[72px_1fr] sm:grid-cols-[100px_1fr] gap-6 sm:gap-10 py-12 sm:py-14">
              {/* Index number */}
              <div className="pt-0.5">
                <span
                  className="font-bold text-sm tabular-nums"
                  style={{ color: '#F5A623', fontVariantNumeric: 'tabular-nums' }}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
              </div>
              {/* Content */}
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
