import type { createServiceClient } from '@/lib/supabase/server'
import { verifyPaystackTransaction } from '@/lib/paystack'
import { isSettled } from '@/lib/adoption-status'

/**
 * conflict: the buyer paid, but someone else got the project first. The payment
 * is left as 'refund_due' for a person to refund in the Paystack dashboard.
 */
export type SettleResult = 'paid' | 'not_paid' | 'mismatch' | 'conflict'

const UNIQUE_VIOLATION = '23505' // raised by mark_project_adopted (migration 009)

/**
 * Ask Paystack about a transaction and activate the adoption only if it is a
 * successful payment, for this adoption, of the amount and currency we asked for.
 * Safe to call repeatedly: Paystack's webhook and redirect both end up here.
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
    .select('amount_cents, currency, status')
    .eq('adoption_id', adoptionId)
    .single()
  if (error || !payment) throw error ?? new Error('Payment record not found')
  if (payment.status === 'refund_due' || payment.status === 'refunded') return 'conflict'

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

  const setPaymentStatus = async (status: string) => {
    const { error } = await serviceClient
      .from('payments')
      .update({ status, paystack_reference: reference, updated_at: new Date().toISOString() })
      .eq('adoption_id', adoptionId)
    if (error) throw error
  }

  await setPaymentStatus('completed')

  // Only a pending adoption: never pull a later status back to active
  const { error: adoptionError } = await serviceClient
    .from('adoptions')
    .update({ status: 'active', updated_at: new Date().toISOString() })
    .eq('id', adoptionId)
    .eq('status', 'pending_payment')

  if (adoptionError?.code === UNIQUE_VIOLATION) {
    console.error('REFUND DUE: project was already adopted. Paystack reference', reference)
    await setPaymentStatus('refund_due')
    await serviceClient.from('adoptions').update({ status: 'cancelled' }).eq('id', adoptionId)
    return 'conflict'
  }
  if (adoptionError) throw adoptionError

  const { data: adoption } = await serviceClient
    .from('adoptions')
    .select('status')
    .eq('id', adoptionId)
    .single()
  if (!isSettled(adoption?.status)) throw new Error('Paid adoption did not become active')

  return 'paid'
}
