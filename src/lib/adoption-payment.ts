import type { createServiceClient } from '@/lib/supabase/server'
import { verifyPaystackTransaction } from '@/lib/paystack'

export type SettleResult = 'paid' | 'not_paid' | 'mismatch'

/**
 * Ask Paystack about a transaction and activate the adoption only if it is a
 * successful payment, for this adoption, of the amount and currency we asked for.
 */
export async function settleAdoptionPayment(
  serviceClient: ReturnType<typeof createServiceClient>,
  adoptionId: string,
  reference: string
): Promise<SettleResult> {
  // References are created as adoption_<id>_<timestamp> in api/adoptions
  if (!reference.startsWith(`adoption_${adoptionId}_`)) return 'mismatch'

  const { data: payment, error } = await serviceClient
    .from('payments')
    .select('amount_cents, currency')
    .eq('adoption_id', adoptionId)
    .single()
  if (error || !payment) throw error ?? new Error('Payment record not found')

  const transaction = await verifyPaystackTransaction(reference)
  if (transaction.status !== 'success') return 'not_paid'
  if (
    transaction.reference !== reference ||
    transaction.currency !== payment.currency ||
    Number(transaction.amount) < Number(payment.amount_cents)
  ) {
    console.error('Paystack amount or currency mismatch for adoption', adoptionId)
    return 'mismatch'
  }

  const updated_at = new Date().toISOString()
  const { error: paymentError } = await serviceClient
    .from('payments')
    .update({ status: 'completed', paystack_reference: reference, updated_at })
    .eq('adoption_id', adoptionId)
  if (paymentError) throw paymentError

  // Only a pending adoption: never pull a later status back to active
  const { error: adoptionError } = await serviceClient
    .from('adoptions')
    .update({ status: 'active', updated_at })
    .eq('id', adoptionId)
    .eq('status', 'pending_payment')
  if (adoptionError) throw adoptionError

  return 'paid'
}
