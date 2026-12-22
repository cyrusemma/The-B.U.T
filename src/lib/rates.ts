import { CURRENCY_CODES, isCurrency, DEFAULT_CURRENCY, type Currency, type Rates } from '@/lib/currency'

// Free daily feed, no key. Its terms require the credit link in BureauFooter.
const RATES_URL = 'https://open.er-api.com/v6/latest/GHS'
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000

/** Today's rates, or null when we have none recent enough to trust with money. */
export async function getRates(): Promise<Rates | null> {
  try {
    const res = await fetch(RATES_URL, {
      next: { revalidate: 12 * 60 * 60 },
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const data = await res.json()
    if (data.result !== 'success' || data.base_code !== 'GHS') return null
    if (!(Date.now() - data.time_last_update_unix * 1000 < MAX_AGE_MS)) return null

    const rates = {} as Rates
    for (const code of CURRENCY_CODES) {
      const rate = data.rates?.[code]
      if (typeof rate !== 'number' || !(rate > 0)) return null
      rates[code] = rate
    }
    return rates
  } catch (error) {
    console.error('Exchange rates unavailable:', error instanceof Error ? error.message : error)
    return null
  }
}

/**
 * Currencies this Paystack account may bill in, from PAYSTACK_CURRENCIES
 * (e.g. "GHS,USD"). Only list what Paystack has enabled for the account:
 * it rejects anything else at checkout.
 */
export function getChargeableCurrencies(): Currency[] {
  const list = (process.env.PAYSTACK_CURRENCIES ?? '')
    .split(',')
    .map((c) => c.trim().toUpperCase())
    .filter(isCurrency)
  return list.length ? list : [DEFAULT_CURRENCY]
}
