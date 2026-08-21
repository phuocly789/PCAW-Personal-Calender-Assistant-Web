'use client'

import { useState } from 'react'
import { createClient } from "@/libs/supabase/client"
import Button from '@mui/material/Button'

interface ConnectDiscordButtonProps {
    isConnected?: boolean
}

export default function ConnectDiscordButton({ isConnected }: ConnectDiscordButtonProps) {
    const supabase = createClient()
    const [loading, setLoading] = useState(false)

    const linkDiscord = async () => {
        setLoading(true)

        const { error } = await supabase.auth.linkIdentity({
            provider: 'discord',
            options: {
                redirectTo: `${window.location.origin}/auth/discord-callback`,
                scopes: 'identify email',
            },
        })

        if (error) {
            console.error('Link Discord error:', error)
            setLoading(false)
        }
        // Nếu thành công, trình duyệt sẽ tự redirect sang Discord OAuth
        // nên không cần setLoading(false) ở nhánh success
    }

    if (isConnected) {
        return null
    }

    return (
        <Button
            variant="contained"
            size="small"
            onClick={linkDiscord}
            disabled={loading}
            sx={{ textTransform: 'none', borderRadius: 2 }}
        >
            {loading ? 'Đang chuyển hướng...' : 'Kết nối'}
        </Button>
    )
}
