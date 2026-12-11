type RateRow = {
  symbol: string
  name: string
  network: string | null
  icon: string | null
  buyRate: string | null
  sellRate: string | null
  currency: string
}

export function LandingRates({ rates }: { rates: RateRow[] }) {
  const fmt = (val: string | null) =>
    val ? `GHS ${Number(val).toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'

  const fallback: RateRow[] = [
    { symbol: 'BTC', name: 'Bitcoin', network: 'Bitcoin', icon: '₿', buyRate: null, sellRate: null, currency: 'GHS' },
    { symbol: 'ETH', name: 'Ethereum', network: 'ERC-20', icon: 'Ξ', buyRate: null, sellRate: null, currency: 'GHS' },
    { symbol: 'USDT', name: 'Tether USD', network: 'TRC-20', icon: '₮', buyRate: null, sellRate: null, currency: 'GHS' },
  ]

  const display = rates.length > 0 ? rates : fallback

  return (
    <section className="py-24 px-6 border-t border-border">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-end justify-between mb-10">
          <div>
            <p className="text-muted-foreground text-xs uppercase tracking-widest mb-2">Live Rates</p>
            <h2 className="text-3xl font-bold text-foreground">Today&apos;s prices</h2>
          </div>
          <span className="text-muted-foreground text-xs">Rates in GHS</span>
        </div>

        <div className="border border-border rounded-lg overflow-hidden">
          {/* Header */}
          <div className="grid grid-cols-4 px-5 py-3 bg-card border-b border-border">
            <span className="text-muted-foreground text-xs uppercase tracking-wider">Asset</span>
            <span className="text-muted-foreground text-xs uppercase tracking-wider">Network</span>
            <span className="text-muted-foreground text-xs uppercase tracking-wider text-right">Buy rate</span>
            <span className="text-muted-foreground text-xs uppercase tracking-wider text-right">Sell rate</span>
          </div>

          {display.map((r, i) => (
            <div
              key={`${r.symbol}-${i}`}
              className="grid grid-cols-4 px-5 py-4 border-b border-border last:border-0 hover:bg-card transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-secondary border border-border flex items-center justify-center text-sm font-bold text-[#F5A623]">
                  {r.icon ?? r.symbol[0]}
                </div>
                <div>
                  <p className="text-foreground text-sm font-medium">{r.symbol}</p>
                  <p className="text-muted-foreground text-xs">{r.name}</p>
                </div>
              </div>
              <div className="flex items-center">
                <span className="text-muted-foreground text-xs bg-secondary border border-border px-2 py-0.5 rounded">
                  {r.network ?? '—'}
                </span>
              </div>
              <div className="flex items-center justify-end">
                <span className={`text-sm font-medium ${r.buyRate ? 'text-foreground' : 'text-muted-foreground'}`}>
                  {fmt(r.buyRate)}
                </span>
              </div>
              <div className="flex items-center justify-end">
                <span className={`text-sm font-medium ${r.sellRate ? 'text-[#22c55e]' : 'text-muted-foreground'}`}>
                  {fmt(r.sellRate)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {rates.length === 0 && (
          <p className="text-center text-muted-foreground text-sm mt-4">Rates will appear once configured by our team.</p>
        )}
      </div>
    </section>
  )
}
