import { api } from '@/service/axios'

interface GoogleSyncPayload {
    accessToken: string
    refreshToken?: string | null
    googleUserId: string
    email?: string | null
    scopes?: string
    expiresIn?: number | null
}

interface DiscordSyncPayload {
    accessToken: string
    supabaseUserId: string
}

export const authApi = {
    googleSync: (payload: GoogleSyncPayload, bearerToken: string) =>
        api.post('/Auth/google-sync', payload, {
            headers: { Authorization: `Bearer ${bearerToken}` },
        }),

    discordSync: (payload: DiscordSyncPayload, bearerToken: string) =>
        api.post('/Auth/discord-sync', payload, {
            headers: { Authorization: `Bearer ${bearerToken}` },
        }),
}
