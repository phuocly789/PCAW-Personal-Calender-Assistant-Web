import { createClient } from '@/libs/supabase/server'
import { authApi } from '@/features/auth/api/auth.api'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url)

    const code = searchParams.get('code')
    const error = searchParams.get('error')

    if (error || !code) {
        return NextResponse.redirect(`${origin}/?sync_error=${error}`)
    }

    const supabase = await createClient()
    const { data: { session }, error: sessionError } = await supabase.auth.exchangeCodeForSession(code)

    if (sessionError || !session) {
        return NextResponse.redirect(`${origin}/?sync_error=${sessionError?.message}`)
    }

    try {
        await authApi.googleSync(
            {
                accessToken: session.provider_token!,
                refreshToken: session.provider_refresh_token,
                googleUserId: session.user.id,
                email: session.user?.email,
                scopes: 'https://www.googleapis.com/auth/calendar',
                expiresIn: session.expires_in,
            },
            session.access_token
        )

        return NextResponse.redirect(`${origin}/?sync_success=true`)
    } catch (err) {
        console.error('Sync error details:', err)
        return NextResponse.redirect(`${origin}/?sync_error=true`)
    }
}
