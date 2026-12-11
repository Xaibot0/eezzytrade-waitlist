export const runtime = 'nodejs'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const query = searchParams.get('q')?.trim()
  if (!query || query.length < 2) {
    return Response.json({ data: [] })
  }

  const apiKey = process.env.CMC_API_KEY
  if (!apiKey) {
    // Fallback: return a minimal set of known assets so the form still works without a key
    const fallback = [
      { symbol: 'BTC', name: 'Bitcoin', slug: 'bitcoin' },
      { symbol: 'ETH', name: 'Ethereum', slug: 'ethereum' },
      { symbol: 'USDT', name: 'Tether', slug: 'tether' },
      { symbol: 'USDC', name: 'USD Coin', slug: 'usd-coin' },
      { symbol: 'BNB', name: 'BNB', slug: 'bnb' },
      { symbol: 'SOL', name: 'Solana', slug: 'solana' },
      { symbol: 'XRP', name: 'XRP', slug: 'xrp' },
      { symbol: 'LTC', name: 'Litecoin', slug: 'litecoin' },
      { symbol: 'DOGE', name: 'Dogecoin', slug: 'dogecoin' },
      { symbol: 'TRX', name: 'TRON', slug: 'tron' },
    ].filter(
      (c) =>
        c.name.toLowerCase().includes(query.toLowerCase()) ||
        c.symbol.toLowerCase().includes(query.toLowerCase()),
    )
    return Response.json({ data: fallback })
  }

  try {
    const res = await fetch(
      `https://pro-api.coinmarketcap.com/v1/cryptocurrency/map?listing_status=active&limit=20&sort=cmc_rank&symbol=${encodeURIComponent(query.toUpperCase())}`,
      {
        headers: { 'X-CMC_PRO_API_KEY': apiKey, Accept: 'application/json' },
        next: { revalidate: 300 },
      },
    )
    if (!res.ok) throw new Error('CMC error')
    const json = await res.json()
    const results = (json.data ?? []).slice(0, 8).map((c: { symbol: string; name: string; slug: string }) => ({
      symbol: c.symbol,
      name: c.name,
      slug: c.slug,
    }))
    return Response.json({ data: results })
  } catch {
    return Response.json({ data: [] })
  }
}
