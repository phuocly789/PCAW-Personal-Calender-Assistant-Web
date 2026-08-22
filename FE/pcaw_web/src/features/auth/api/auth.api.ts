import axios from 'axios'

// Instance riêng cho route handler phía server (auth callback) — không dùng
// chung `api` của service/axios.ts vì instance đó có interceptor gọi
// createBrowserClient().auth.getSession(), chỉ chạy được trong trình duyệt.
// Ở đây token luôn được truyền thẳng vào từng request nên không cần interceptor.
const serverApi = axios.create({
    baseURL: process.env.NEXT_PUBLIC_DOTNET_API_URL,
    headers: { 'Content-Type': 'application/json' },
})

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
        serverApi.post('/Auth/google-sync', payload, {
            headers: { Authorization: `Bearer ${bearerToken}` },
        }),

    discordSync: (payload: DiscordSyncPayload, bearerToken: string) =>
        serverApi.post('/Auth/discord-sync', payload, {
            headers: { Authorization: `Bearer ${bearerToken}` },
        }),
}
