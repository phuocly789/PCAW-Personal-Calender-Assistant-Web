import { createClient } from '@/libs/supabase/server'
import { authApi } from '@/features/auth/api/auth.api'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url)

    const code = searchParams.get('code')
    const error = searchParams.get('error')

    if (error || !code) {
        return NextResponse.redirect(`${origin}/?discord_link_error=${error ?? 'missing_code'}`)
    }

    const supabase = await createClient()
    const { data: { session }, error: sessionError } = await supabase.auth.exchangeCodeForSession(code)

    if (sessionError || !session) {
        return NextResponse.redirect(`${origin}/?discord_link_error=${sessionError?.message}`)
    }

    try {
        await authApi.discordSync(
            {
                accessToken: session.provider_token!,
                supabaseUserId: session.user.id,
            },
            session.access_token
        )

        return NextResponse.redirect(`${origin}/?discord_link_success=true`)
    } catch (err: any) {
        console.error('Discord link sync error:', err?.response?.data || err.message)
        return NextResponse.redirect(`${origin}/?discord_link_error=true`)
    }
}
