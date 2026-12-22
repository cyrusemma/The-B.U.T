import { createClient, createServiceClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { initializePaystackPayment } from '@/lib/paystack'
import { DEFAULT_CURRENCY, chargeCurrencyFor, convert, toCurrency, toSubunits } from '@/lib/currency'
import { getChargeableCurrencies, getRates } from '@/lib/rates'

// Simple in-memory rate limiter for adoption attempts (key: userId)
const adoptionAttempts = new Map<string, { count: number; reset: number }>()
const RATE_LIMIT_WINDOW = 60 * 60 * 1000 // 1 hour
const MAX_ATTEMPTS = 10 // max 10 adoption attempts per hour

// While one buyer is at checkout, others wait this long before they can start
const CHECKOUT_HOLD_MINUTES = 30

function checkRateLimit(userId: string): boolean {
  const now = Date.now()
  const userLimit = adoptionAttempts.get(userId)

  // Reset if window expired
  if (!userLimit || userLimit.reset < now) {
    adoptionAttempts.set(userId, { count: 1, reset: now + RATE_LIMIT_WINDOW })
    return true
  }

  // Check if limit exceeded
  if (userLimit.count >= MAX_ATTEMPTS) {
    return false
  }

  // Increment counter
  userLimit.count++
  return true
}

export async function POST(request: Request) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // 🔒 SECURITY: Rate limit adoption attempts
  if (!checkRateLimit(user.id)) {
    return NextResponse.json(
      { error: 'Too many adoption attempts. Please try again later.' },
      { status: 429 }
    )
  }

  const { projectId } = await request.json()

  if (!projectId) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  // Check project isn't already adopted
  const { data: project } = await supabase
    .from('projects')
    .select('*')
    .eq('id', projectId)
    .single()

  if (!project || project.is_adopted) {
    return NextResponse.json({ error: 'Project already adopted' }, { status: 409 })
  }

  // Prevent self-adoption
  if (user.id === project.creator_id) {
    return NextResponse.json({ error: 'You cannot adopt your own project' }, { status: 400 })
  }

  // Get adopter email for Paystack
  const { data: adopterProfile } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', user.id)
    .single()

  const { data: { user: authUser } } = await supabase.auth.getUser()
  if (!authUser?.email) {
    return NextResponse.json({ error: 'User email not found' }, { status: 400 })
  }

  const serviceClient = createServiceClient()
  const adoptionType = project.adoption_type
  const pricePaid = project.adoption_price ?? null
  const isPaid = adoptionType === 'resurrection_rights' && typeof pricePaid === 'number' && pricePaid > 0

  if (isPaid) {
    const { data: held } = await serviceClient
      .from('adoptions')
      .select('id')
      .eq('project_id', projectId)
      .eq('status', 'pending_payment')
      .neq('adopter_id', user.id)
      .gt('created_at', new Date(Date.now() - CHECKOUT_HOLD_MINUTES * 60 * 1000).toISOString())
      .limit(1)
    if (held?.length) {
      return NextResponse.json(
        { error: `Someone else is paying for this project. If they don't finish, you can try again in ${CHECKOUT_HOLD_MINUTES} minutes.` },
        { status: 409 }
      )
    }
  }

  const listingCurrency = toCurrency(project.price_currency)

  // Work out the charge before creating anything, in case rates are unavailable
  const chargeCurrency = chargeCurrencyFor(listingCurrency, getChargeableCurrencies())
  let chargeAmount = pricePaid ?? 0
  if (isPaid && chargeCurrency !== listingCurrency) {
    const rates = await getRates()
    if (!rates) {
      return NextResponse.json(
        { error: 'Exchange rates are unavailable right now. Please try again later.' },
        { status: 503 }
      )
    }
    chargeAmount = convert(chargeAmount, listingCurrency, chargeCurrency, rates)
  }

  // Create adoption record
  const { data: adoption, error: adoptionError } = await serviceClient
    .from('adoptions')
    .insert({
      project_id: projectId,
      adopter_id: user.id,
      creator_id: project.creator_id,
      adoption_type: adoptionType,
      price_paid: pricePaid ?? null,
      // Cedis are the column default
      ...(listingCurrency !== DEFAULT_CURRENCY && { price_currency: listingCurrency }),
      status: isPaid ? 'pending_payment' : 'active',
    })
    .select('id')
    .single()

  // Raised when a project is adopted twice at once (migration 009)
  if (adoptionError?.code === '23505') {
    return NextResponse.json({ error: 'Project already adopted' }, { status: 409 })
  }
  if (adoptionError || !adoption) {
    return NextResponse.json({ error: 'Failed to create adoption' }, { status: 500 })
  }

  // If paid, create Paystack session
  if (isPaid) {
    try {
      const amountSubunits = toSubunits(chargeAmount)
      const bureauSubunits = Math.round(amountSubunits * 0.1)
      const creatorSubunits = amountSubunits - bureauSubunits

      // Create payment record
      const { error: paymentError } = await serviceClient.from('payments').insert({
        adoption_id: adoption.id,
        amount_cents: amountSubunits,
        creator_receives_cents: creatorSubunits,
        bureau_receives_cents: bureauSubunits,
        status: 'pending',
        currency: chargeCurrency,
        payment_method: 'paystack',
      })

      if (paymentError) {
        throw paymentError
      }

      // Initialize Paystack payment
      const paystackResponse = await initializePaystackPayment({
        email: authUser.email,
        amount: amountSubunits,
        currency: chargeCurrency,
        reference: `adoption_${adoption.id}_${Date.now()}`,
        metadata: {
          adoption_id: adoption.id,
          project_id: projectId,
          project_title: project.title,
        },
        callback_url: `${process.env.NEXT_PUBLIC_APP_URL}/api/adoptions/${adoption.id}/paystack-callback`,
      })

      return NextResponse.json(
        { id: adoption.id, checkoutUrl: paystackResponse.authorization_url },
        { status: 201 }
      )
    } catch (error) {
      console.error('Paystack initialization error:', error)
      // Release the checkout hold
      await serviceClient.from('adoptions').update({ status: 'cancelled' }).eq('id', adoption.id)
      return NextResponse.json(
        { error: 'Failed to initialize payment. Please try again.' },
        { status: 500 }
      )
    }
  }

  return NextResponse.json({ id: adoption.id }, { status: 201 })
}

export async function GET(request: Request) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { searchParams } = new URL(request.url)
  const role = searchParams.get('role') // 'adopter' | 'creator'

  let query = supabase
    .from('adoptions')
    .select('*, projects(*), profiles!adopter_id(*)')
    .order('created_at', { ascending: false })

  if (role === 'adopter') {
    query = query.eq('adopter_id', user.id)
  } else if (role === 'creator') {
    query = query.eq('creator_id', user.id)
  } else {
    query = query.or(`adopter_id.eq.${user.id},creator_id.eq.${user.id}`)
  }

  const { data, error } = await query
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json(data)
}
