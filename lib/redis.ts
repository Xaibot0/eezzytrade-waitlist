import { Redis } from '@upstash/redis'

export const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

export const BINANCE_PRICES_KEY = 'binance:prices'
export const BINANCE_PRICES_TTL = 10 // seconds — refresh every 10s
export const USDT_BASE_RATES_KEY = 'eezzy:usdt_base_rates'
