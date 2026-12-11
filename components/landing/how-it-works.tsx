const steps = [
  {
    number: '01',
    title: 'Create your account',
    description: 'Sign up in seconds. No KYC delays, just your email and a password.',
  },
  {
    number: '02',
    title: 'Place your order',
    description: 'Choose to buy or sell, pick your asset, enter the amount, and lock your rate.',
  },
  {
    number: '03',
    title: 'Make payment',
    description: 'For buys — pay into our bank or mobile money account and upload your receipt.',
  },
  {
    number: '04',
    title: 'Receive your crypto',
    description: 'Our team confirms payment and sends your crypto directly to your wallet — fast.',
  },
]

export function LandingHowItWorks() {
  return (
    <section className="py-24 px-6 border-t border-border">
      <div className="max-w-4xl mx-auto">
        <div className="mb-16">
          <p className="text-muted-foreground text-xs uppercase tracking-widest mb-2">Simple process</p>
          <h2 className="text-3xl font-bold text-foreground">How it works</h2>
        </div>

        <div className="grid md:grid-cols-2 gap-px bg-secondary border border-border rounded-lg overflow-hidden">
          {steps.map((step) => (
            <div key={step.number} className="bg-background p-8 hover:bg-sidebar transition-colors">
              <span className="text-[#F5A623] text-xs font-bold tracking-widest">{step.number}</span>
              <h3 className="text-foreground font-semibold text-lg mt-3 mb-2">{step.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
