import { createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { verifyPaystackWebhookSignature } from '@/lib/paystack'
import { settleAdoptionPayment } from '@/lib/adoption-payment'
import { isSettled } from '@/lib/adoption-status'

/**
 * Paystack's webhook. An account has one webhook address, so the adoption is
 * read from the reference: adoption_<id>_<timestamp>, set in api/adoptions.
 */
export async function POST(request: Request) {
  try {
    // 🔒 CRITICAL: Verify webhook signature to prevent forged webhooks
    const body = await request.text()
    const signature = request.headers.get('x-paystack-signature')

    if (!verifyPaystackWebhookSignature(body, signature)) {
      console.warn('Invalid webhook signature detected')
      return NextResponse.json(
        { error: 'Invalid webhook signature' },
        { status: 401 }
      )
    }

    const webhookData = JSON.parse(body)

    // Only process charge.success events
    if (webhookData.event !== 'charge.success') {
      return NextResponse.json({ status: 'ok' }, { status: 200 })
    }

    const reference = String(webhookData.data?.reference ?? '')
    const adoptionId = reference.match(/^adoption_(.+)_\d+$/)?.[1]

    // A payment from something else on the same Paystack account
    if (!adoptionId) {
      return NextResponse.json({ status: 'ok' }, { status: 200 })
    }

    const serviceClient = createServiceClient()

    const { data: adoption, error: adoptionFetchError } = await serviceClient
      .from('adoptions')
      .select('id, status')
      .eq('id', adoptionId)
      .single()

    if (adoptionFetchError || !adoption) {
      return NextResponse.json(
        { error: 'Adoption not found' },
        { status: 404 }
      )
    }

    // Prevent double-processing
    if (isSettled(adoption.status)) {
      return NextResponse.json({ status: 'ok' }, { status: 200 })
    }

    const result = await settleAdoptionPayment(serviceClient, adoptionId, reference)

    if (result === 'not_paid') {
      await serviceClient
        .from('payments')
        .update({
          status: 'failed',
          paystack_reference: reference,
          updated_at: new Date().toISOString(),
        })
        .eq('adoption_id', adoptionId)
    }

    return NextResponse.json({ status: 'ok' }, { status: 200 })
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Unknown error'
    console.error('Paystack webhook error:', { error: errorMsg })
    // Paystack retries on an error status, so a brief outage can't lose a payment
    return NextResponse.json({ error: 'Could not process webhook' }, { status: 500 })
  }
}
