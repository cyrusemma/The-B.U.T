'use client'

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import {
  DEFAULT_CURRENCY, chargeCurrencyFor, convert, isCurrency,
  type Currency, type Rates,
} from '@/lib/currency'

const STORAGE_KEY = 'bureau-currency'

interface CurrencyContextValue {
  currency: Currency
  setCurrency: (currency: Currency) => void
  rates: Rates | null
  chargeable: Currency[]
}

const CurrencyContext = createContext<CurrencyContextValue>({
  currency: DEFAULT_CURRENCY,
  setCurrency: () => {},
  rates: null,
  chargeable: [DEFAULT_CURRENCY],
})

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<Currency>(DEFAULT_CURRENCY)
  const [rates, setRates] = useState<Rates | null>(null)
  const [chargeable, setChargeable] = useState<Currency[]>([DEFAULT_CURRENCY])

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      if (isCurrency(saved)) setCurrencyState(saved)
    } catch {
      // Storage blocked: stay on cedis
    }

    let cancelled = false
    fetch('/api/rates')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return
        setRates(data.rates)
        setChargeable(data.chargeable)
      })
      .catch(() => {
        // Without rates, every price simply shows in its own currency
      })
    return () => { cancelled = true }
  }, [])

  const setCurrency = useCallback((next: Currency) => {
    setCurrencyState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Still applies for this visit
    }
  }, [])

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, rates, chargeable }}>
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency() {
  return useContext(CurrencyContext)
}

/** What a listed price will be billed as. `amount` is null if rates are missing. */
export function useCharge(amount: number, listing: Currency) {
  const { rates, chargeable } = useCurrency()
  const currency = chargeCurrencyFor(listing, chargeable)
  return {
    currency,
    converted: currency !== listing,
    amount: currency === listing ? amount : rates ? convert(amount, listing, currency, rates) : null,
  }
}
