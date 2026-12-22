import { createServiceClient, createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { settleAdoptionPayment } from '@/lib/adoption-payment'

// Where Paystack sends the buyer's browser after checkout. If they never get
// here, api/webhooks/paystack settles the payment instead.
export async function GET(
  request: Request,
  { params }: { params: { adoptionId: string } }
) {
  const { searchParams } = new URL(request.url)
  const reference = searchParams.get('reference')

  if (!reference) {
    return NextResponse.json({ error: 'Missing reference' }, { status: 400 })
  }

  try {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_APP_URL}/adoption/${params.adoptionId}?payment=unauthorized`
      )
    }

    // Verify this user owns the adoption
    const { data: adoption } = await supabase
      .from('adoptions')
      .select('adopter_id')
      .eq('id', params.adoptionId)
      .single()

    if (!adoption || adoption.adopter_id !== user.id) {
      return NextResponse.redirect(
        `${process.env.NEXT_PUBLIC_APP_URL}/adoption/${params.adoptionId}?payment=forbidden`
      )
    }

    const serviceClient = createServiceClient()

    const result = await settleAdoptionPayment(serviceClient, params.adoptionId, reference)

    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_APP_URL}/adoption/${params.adoptionId}?payment=${result === 'paid' ? 'success' : result === 'conflict' ? 'conflict' : 'failed'}`
    )
  } catch (error) {
    console.error('Paystack callback error:', error instanceof Error ? error.message : 'Unknown')
    return NextResponse.redirect(
      `${process.env.NEXT_PUBLIC_APP_URL}/adoption/${params.adoptionId}?payment=error`
    )
  }
}
