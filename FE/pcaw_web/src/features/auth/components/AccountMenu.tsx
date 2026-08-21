'use client'

import { useState } from 'react'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Divider from '@mui/material/Divider'
import Typography from '@mui/material/Typography'
import Avatar from '@mui/material/Avatar'
import Badge from '@mui/material/Badge'
import Stack from '@mui/material/Stack'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded'
import ConnectDiscordButton from '@/features/auth/components/ConnectDiscordButton'
import GoogleIcon from '@/components/icons/GoogleIcon'
import DiscordIcon from '@/components/icons/DiscordIcon'

interface AccountMenuProps {
    email: string
    avatarUrl?: string | null
    discordConnected: boolean
    discordAvatarUrl?: string | null
    discordUsername?: string | null
    onLogout: () => void
}

export default function AccountMenu({
    email,
    avatarUrl,
    discordConnected,
    discordAvatarUrl,
    discordUsername,
    onLogout,
}: AccountMenuProps) {
    const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null)
    const open = Boolean(anchorEl)

    return (
        <>
            <Button
                onClick={(e) => setAnchorEl(e.currentTarget)}
                color="inherit"
                endIcon={<ExpandMoreIcon />}
                sx={{ textTransform: 'none' }}
            >
                <Badge variant="dot" color="error" invisible={discordConnected}>
                    <Avatar
                        src={avatarUrl ?? undefined}
                        slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
                        sx={{ width: 28, height: 28, fontSize: 14, bgcolor: 'primary.main' }}
                    >
                        {email.charAt(0).toUpperCase()}
                    </Avatar>
                </Badge>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    noWrap
                    sx={{
                        ml: 1.5,
                        display: { xs: 'none', sm: 'block' },
                        maxWidth: { sm: 160, md: 220 },
                    }}
                >
                    {email}
                </Typography>
            </Button>

            <Menu
                anchorEl={anchorEl}
                open={open}
                onClose={() => setAnchorEl(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                slotProps={{
                    paper: {
                        elevation: 3,
                        sx: { width: 300, borderRadius: 3, mt: 1, overflow: 'hidden' },
                    },
                    list: { sx: { p: 0 } },
                }}
            >
                <Box sx={{ px: 2.5, py: 2, bgcolor: 'action.hover' }}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                        <Avatar
                            src={avatarUrl ?? undefined}
                            slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
                            sx={{ width: 44, height: 44, bgcolor: 'primary.main' }}
                        >
                            {email.charAt(0).toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                                {email}
                            </Typography>
                            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', mt: 0.25 }}>
                                <GoogleIcon sx={{ fontSize: '13px !important' }} />
                                <Typography variant="caption" color="success.main" sx={{ fontWeight: 500 }}>
                                    Đã liên kết Google
                                </Typography>
                            </Stack>
                        </Box>
                    </Stack>
                </Box>

                <Divider />

                <Box sx={{ px: 2.5, py: 1.75 }}>
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                        <Badge
                            overlap="circular"
                            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                            badgeContent={
                                <Box
                                    sx={{
                                        width: 16,
                                        height: 16,
                                        borderRadius: '50%',
                                        bgcolor: '#5865F2',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        border: '2px solid',
                                        borderColor: 'background.paper',
                                    }}
                                >
                                    <DiscordIcon sx={{ fontSize: 9, color: '#fff' }} />
                                </Box>
                            }
                        >
                            <Avatar
                                src={discordConnected ? (discordAvatarUrl ?? undefined) : undefined}
                                slotProps={{ img: { referrerPolicy: 'no-referrer' } }}
                                sx={{ width: 36, height: 36, bgcolor: '#5865F2' }}
                            >
                                <DiscordIcon sx={{ fontSize: 18, color: '#fff' }} />
                            </Avatar>
                        </Badge>
                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                                {discordConnected && discordUsername ? discordUsername : 'Discord'}
                            </Typography>
                            <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                                {discordConnected && (
                                    <CheckCircleIcon sx={{ fontSize: 13 }} color="success" />
                                )}
                                <Typography
                                    variant="caption"
                                    color={discordConnected ? 'success.main' : 'text.secondary'}
                                >
                                    {discordConnected ? 'Đã liên kết' : 'Chưa liên kết — bot sẽ không phản hồi'}
                                </Typography>
                            </Stack>
                        </Box>
                        <ConnectDiscordButton isConnected={discordConnected} />
                    </Stack>
                </Box>

                <Divider />

                <MenuItem
                    onClick={onLogout}
                    sx={{ px: 2.5, py: 1.5, gap: 1.5, color: 'error.main' }}
                >
                    <LogoutRoundedIcon fontSize="small" />
                    <Typography variant="body2" sx={{ fontWeight: 600, color: 'inherit' }}>
                        Đăng xuất
                    </Typography>
                </MenuItem>
            </Menu>
        </>
    )
}
