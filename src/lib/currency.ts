/**
 * Currency rules shared by the browser and the server. No secrets here.
 *
 * Three currencies can be involved in one price:
 *  - listing: what the creator priced the project in (projects.price_currency)
 *  - viewing: what the visitor chose to see prices in (display only, approximate)
 *  - charge:  what Paystack bills (see chargeCurrencyFor)
 */
export const CURRENCIES = {
  GHS: { symbol: 'GH₵', name: 'Ghana cedi', min: 1 },
  USD: { symbol: '$', name: 'US dollar', min: 2 },
  EUR: { symbol: '€', name: 'Euro', min: 1 },
  GBP: { symbol: '£', name: 'British pound', min: 1 },
  NGN: { symbol: '₦', name: 'Nigerian naira', min: 100 },
  KES: { symbol: 'KSh', name: 'Kenyan shilling', min: 10 },
  ZAR: { symbol: 'R', name: 'South African rand', min: 5 },
} as const

export type Currency = keyof typeof CURRENCIES
export const CURRENCY_CODES = Object.keys(CURRENCIES) as Currency[]
export const DEFAULT_CURRENCY: Currency = 'GHS'

/** projects.adoption_price is DECIMAL(10, 2). */
export const MAX_PRICE = 99_999_999.99

/** Units of each currency per one Ghana cedi. */
export type Rates = Record<Currency, number>

export function isCurrency(value: unknown): value is Currency {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(CURRENCIES, value)
}

/** Rows from before price_currency existed are all in cedis. */
export function toCurrency(value: unknown): Currency {
  return isCurrency(value) ? value : DEFAULT_CURRENCY
}

export function convert(amount: number, from: Currency, to: Currency, rates: Rates): number {
  if (from === to) return amount
  return Math.round((amount / rates[from]) * rates[to] * 100) / 100
}

/** Whole amounts lose the ".00": GH₵250, $19.50 */
export function formatMoney(amount: number, currency: Currency): string {
  const digits = Number.isInteger(amount) ? 0 : 2
  return CURRENCIES[currency].symbol + amount.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

/** Paystack wants pesewas, cents, kobo... All supported currencies have 100. */
export function toSubunits(amount: number): number {
  return Math.round(amount * 100)
}

/** Bill in the listing currency if the Paystack account can, else convert. */
export function chargeCurrencyFor(listing: Currency, chargeable: Currency[]): Currency {
  if (chargeable.includes(listing)) return listing
  return chargeable.includes(DEFAULT_CURRENCY) ? DEFAULT_CURRENCY : chargeable[0] ?? DEFAULT_CURRENCY
}

/** Returns an error message, or null when the price is fine. */
export function priceError(amount: number, currency: Currency): string | null {
  const { min } = CURRENCIES[currency]
  if (!Number.isFinite(amount) || amount < min) {
    return `The lowest price is ${formatMoney(min, currency)}`
  }
  return amount > MAX_PRICE ? 'That price is too high' : null
}
