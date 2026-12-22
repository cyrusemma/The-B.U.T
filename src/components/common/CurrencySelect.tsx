'use client'

import { cn } from '@/lib/utils/cn'
import { CURRENCIES, CURRENCY_CODES, type Currency } from '@/lib/currency'
import { useCurrency } from '@/components/common/CurrencyProvider'

/** Site-wide choice of which currency to show prices in. */
export function CurrencySelect({ className }: { className?: string }) {
  const { currency, setCurrency } = useCurrency()

  return (
    <select
      value={currency}
      onChange={(e) => setCurrency(e.target.value as Currency)}
      aria-label="Show prices in"
      title={`Show prices in ${CURRENCIES[currency].name}`}
      className={cn(
        'bg-transparent border border-bureau-ink/10 rounded px-2 py-1.5 font-sans text-xs text-bureau-muted',
        'hover:text-bureau-text hover:border-bureau-ink/20 transition-colors cursor-pointer',
        className
      )}
    >
      {CURRENCY_CODES.map((code) => (
        <option key={code} value={code} className="bg-bureau-surface text-bureau-text">
          {code} {CURRENCIES[code].symbol}
        </option>
      ))}
    </select>
  )
}
