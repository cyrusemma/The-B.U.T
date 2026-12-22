import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { safeNext } from '@/lib/utils/safe-next'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const next = safeNext(searchParams.get('next'))

  if (code) {
    const supabase = createClient()
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error && data.user) {
      // Ensure profile exists
      const { data: profile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', data.user.id)
        .single()

      if (!profile) {
        const username =
          data.user.email?.split('@')[0].replace(/[^a-z0-9]/gi, '') +
          '_' +
          Math.floor(Math.random() * 1000)

        await supabase.from('profiles').insert({
          id: data.user.id,
          username: username.toLowerCase(),
          display_name: data.user.email?.split('@')[0] ?? 'Anonymous',
        })
      }

      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  return NextResponse.redirect(`${origin}/login?error=verification_failed`)
}
