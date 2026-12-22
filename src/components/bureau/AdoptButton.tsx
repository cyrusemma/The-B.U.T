'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { HeartHandshake } from 'lucide-react'
import { formatMoney, toCurrency } from '@/lib/currency'
import { useCharge } from '@/components/common/CurrencyProvider'

interface AdoptButtonProps {
  projectId: string
  adoptionType: string
  price: number | null
  currency?: string | null
}

export default function AdoptButton({ projectId, adoptionType, price, currency }: AdoptButtonProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isPaid = adoptionType === 'resurrection_rights' && typeof price === 'number' && price > 0
  const listing = toCurrency(currency)
  const charge = useCharge(price ?? 0, listing)
  const label = isPaid ? `Adopt for ${formatMoney(price, listing)}` : 'Adopt This Project'

  async function handleAdopt() {
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/adoptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error ?? 'Could not start adoption')
        return
      }

      // Paid: redirect to Paystack checkout
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl
        return
      }

      // Free: go straight to the adoption chat
      router.push(`/adoption/${data.id}`)
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full space-y-1.5">
      <button
        type="button"
        onClick={handleAdopt}
        disabled={loading}
        className="w-full inline-flex items-center justify-center gap-2 bg-bureau-gold hover:bg-bureau-amber
                   text-bureau-on-gold font-semibold text-xs px-4 py-2.5 rounded-lg transition-all duration-200
                   hover:-translate-y-0.5 hover:shadow-[0_0_20px_rgba(229,193,133,0.30)]
                   disabled:opacity-50 disabled:cursor-not-allowed disabled:translate-y-0"
      >
        {loading ? (
          <>
            <span className="w-3 h-3 border-2 border-bureau-on-gold/30 border-t-bureau-on-gold rounded-full animate-spin" />
            Processing…
          </>
        ) : (
          <>
            <HeartHandshake size={14} />
            {label}
          </>
        )}
      </button>

      {isPaid && charge.converted && charge.amount !== null && (
        <p className="font-sans text-[0.65rem] text-bureau-dim text-center">
          Charged as about {formatMoney(charge.amount, charge.currency)}
        </p>
      )}

      {error && (
        <p className="font-sans text-[0.65rem] text-bureau-red text-center">{error}</p>
      )}
    </div>
  )
}
