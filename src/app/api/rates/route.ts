import { NextResponse, type NextRequest } from 'next/server'
import { getChargeableCurrencies, getRates } from '@/lib/rates'

export async function GET(request: NextRequest) {
  // Reading the request keeps this out of the build, so a build without
  // network can't bake in "no rates". The feed itself is cached in getRates.
  void request.headers
  const rates = await getRates()
  return NextResponse.json(
    { rates, chargeable: getChargeableCurrencies() },
    { headers: { 'Cache-Control': rates ? 'public, max-age=3600' : 'no-store' } }
  )
}
