import { LegalLayout } from '@/components/landing/legal-layout'

export const metadata = {
  title: 'Privacy Policy — EezzyTrade',
  description: 'How EezzyTrade collects, uses, and protects your personal information.',
}

const EFFECTIVE_DATE = 'July 20, 2026'

const SECTIONS = [
  {
    title: 'Introduction',
    body: `EezzyTrade ("we", "our", or "us") is committed to protecting your personal information. This Privacy Policy explains what data we collect when you use our platform, how we use it, and your rights in relation to it. By creating an account or using our services, you agree to the collection and use of information described in this policy.`,
  },
  {
    title: 'Information We Collect',
    body: `We collect account information (your name and email address), transaction data (order details, asset types, amounts, wallet addresses, payment method information, and payment proof uploads), communication data (messages exchanged with our team through the in-platform order chat), and technical data (IP address, browser type, device information, and session data collected automatically when you use our platform).`,
  },
  {
    title: 'How We Use Your Information',
    body: `We use the data we collect to create and manage your account, process and settle your buy and sell orders, communicate with you about orders and platform changes, detect and prevent fraud and unauthorised transactions, comply with applicable legal and regulatory obligations, and improve our platform based on usage patterns.`,
  },
  {
    title: 'Data Sharing & Disclosure',
    body: `We do not sell, trade, or rent your personal data to third parties. We may share your information with trusted service providers who assist us in operating the platform and are contractually bound to protect your data; when required by law, court order, or governmental authority; or in the event of a merger, acquisition, or sale of assets.`,
  },
  {
    title: 'Data Retention',
    body: `We retain your personal data for as long as your account is active and for a reasonable period thereafter to fulfil our legal obligations, resolve disputes, and enforce our agreements. Transaction records may be retained for up to seven (7) years in accordance with applicable financial record-keeping requirements.`,
  },
  {
    title: 'Security',
    body: `We implement industry-standard security measures including encrypted data transmission (TLS), hashed password storage, and access controls that restrict who within our team can view sensitive information. No method of electronic transmission or storage is 100% secure, and we cannot guarantee absolute security.`,
  },
  {
    title: 'Your Rights',
    body: `You have the right to access the personal data we hold about you, request correction of inaccurate data, request deletion of your account and associated data (subject to legal retention requirements), and object to or restrict certain types of processing. To exercise any of these rights, contact us at privacy@eezzytrade.com.`,
  },
  {
    title: 'Cookies',
    body: `We use session cookies solely to maintain your authenticated session on the platform. We do not use third-party tracking or advertising cookies. You can disable cookies in your browser settings, but doing so may prevent you from logging in.`,
  },
  {
    title: 'Changes to this Policy',
    body: `We may update this Privacy Policy from time to time. When we do, we will revise the effective date at the top of this page. Continued use of the platform after changes are posted constitutes your acceptance of the updated policy.`,
  },
  {
    title: 'Contact Us',
    body: `If you have questions or concerns about this Privacy Policy or how we handle your data, please contact us at privacy@eezzytrade.com or write to EezzyTrade, Accra, Ghana.`,
  },
]

export default function PrivacyPage() {
  return (
    <LegalLayout>
      <article className="max-w-[860px] mx-auto px-6 sm:px-10 py-24 sm:py-32">

        {/* ── HERO ── */}
        <div className="mb-20">
          <h1 className="font-bold leading-[1.08] tracking-[-0.03em] mb-6">
            <span className="block text-white text-5xl sm:text-6xl lg:text-7xl">Privacy</span>
            <span className="block text-[#F5A623] text-5xl sm:text-6xl lg:text-7xl">Policy.</span>
          </h1>
          <p className="text-muted-foreground text-base sm:text-lg leading-relaxed max-w-lg mb-8">
            How we collect, use, and protect your personal information when you use EezzyTrade.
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
