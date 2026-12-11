/**
 * Core conversion math — shared between server actions and client components.
 *
 * User is SELLING fromAsset and BUYING toAsset.
 * Spread is baked into the toAmount (reduces what user receives). No separate fee line.
 *
 * toAmount = (fromAmount × fromUsdtPrice) / (toUsdtPrice × (1 + spread/100))
 */
export function computeConversion(
  fromAmount: number,
  fromUsdtPrice: number, // live price of fromAsset in USDT
  toUsdtPrice: number,   // live price of toAsset in USDT
  spreadPercent: number, // e.g. 1.5 means 1.5%
): { toAmount: number; usdtValue: number; effectiveRate: number } {
  const usdtValue = fromAmount * fromUsdtPrice
  const divisor = toUsdtPrice * (1 + spreadPercent / 100)
  const toAmount = usdtValue / divisor
  // How many toAsset per 1 fromAsset (after spread)
  const effectiveRate = fromUsdtPrice / divisor
  return { toAmount, usdtValue, effectiveRate }
}
