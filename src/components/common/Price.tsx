'use client'

import { convert, formatMoney, toCurrency } from '@/lib/currency'
import { useCurrency } from '@/components/common/CurrencyProvider'

interface PriceProps {
  amount: number
  /** projects.price_currency */
  currency?: string | null
  /** Show the creator's own price first, with the conversion after it. */
  withOriginal?: boolean
}

/** A price in the visitor's chosen currency; "≈" marks a conversion. */
export default function Price({ amount, currency, withOriginal }: PriceProps) {
  const { currency: viewing, rates } = useCurrency()
  const listing = toCurrency(currency)
  const original = formatMoney(amount, listing)

  if (viewing === listing || !rates) return <>{original}</>

  const converted = `≈ ${formatMoney(convert(amount, listing, viewing, rates), viewing)}`
  if (withOriginal) {
    return <>{original} <span className="text-[0.7em] opacity-80 whitespace-nowrap">{converted}</span></>
  }
  return <span title={`Listed at ${original}`}>{converted}</span>
}
