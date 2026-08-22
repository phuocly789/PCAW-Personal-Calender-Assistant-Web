'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/libs/supabase/client'
import { api } from '@/service/axios'
import { calendarApi, CalendarEvent } from '@/features/calendar/api/calendar.api'
import { useCategories, resolveCategoryColor, resolveCategoryLabel } from '@/features/calendar/hooks/useCategories'
import { alpha } from '@mui/material/styles'
import TimeBreakdownBar from '@/features/calendar/components/TimeBreakdownBar'
import AccountMenu from '@/features/auth/components/AccountMenu'
import GuideDialog from '@/features/guide/components/GuideDialog'
import WelcomeSplash from '@/features/guide/components/WelcomeSplash'
import JoinDiscordDialog from '@/features/guide/components/JoinDiscordDialog'
import AppFooter from '@/components/AppFooter'
import AppLogo from '@/components/icons/AppLogo'
import GoogleLoginButton from '@/components/GoogleLoginButton'
import StatTile from '@/features/home/components/StatTile'
import UpcomingTicker from '@/features/home/components/UpcomingTicker'
import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Grid from '@mui/material/Grid'
import Stack from '@mui/material/Stack'
import Alert from '@mui/material/Alert'
import CircularProgress from '@mui/material/CircularProgress'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import InsightsOutlinedIcon from '@mui/icons-material/InsightsOutlined'
import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined'
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined'
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined'
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined'

const FEEDBACK_MESSAGES: Record<string, { severity: 'success' | 'error'; text: string }> = {
    sync_success: { severity: 'success', text: 'Đồng bộ tài khoản Google thành công.' },
    sync_error: { severity: 'error', text: 'Đồng bộ tài khoản Google thất bại, vui lòng thử lại.' },
    discord_link_success: { severity: 'success', text: 'Kết nối Discord thành công.' },
    discord_link_error: { severity: 'error', text: 'Kết nối Discord thất bại, vui lòng thử lại.' },
}

function formatEventTime(startIso?: string | null, endIso?: string | null) {
    if (!startIso) return ''
    const date = new Date(startIso)
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)

    const startTime = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    const time = endIso
        ? `${startTime} - ${new Date(endIso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
        : startTime

    if (date.toDateString() === today.toDateString()) return `Hôm nay, ${time}`
    if (date.toDateString() === tomorrow.toDateString()) return `Ngày mai, ${time}`
    return `${date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}, ${time}`
}

export default function HomeView() {
    const [user, setUser] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [feedbackDismissed, setFeedbackDismissed] = useState(false)
    const [welcomeOpen, setWelcomeOpen] = useState(false)
    const [guideOpen, setGuideOpen] = useState(false)
    const searchParams = useSearchParams()
    const [joinDiscordOpen, setJoinDiscordOpen] = useState(() => !!searchParams.get('discord_link_success'))

    useEffect(() => {
        const loadUser = async () => {
            try {
                const supabase = createClient()

                const {
                    data: { user },
                } = await supabase.auth.getUser()

                setUser(user)

                if (user) {
                    const response = await api.get('/Auth/me')
                    setUser((prev: any) => ({ ...prev, ...response.data }))

                    const guideKey = `pcaw_guide_seen_v1:${user.id}`
                    try {
                        if (!window.localStorage.getItem(guideKey)) {
                            setWelcomeOpen(true)
                            window.localStorage.setItem(guideKey, '1')
                        }
                    } catch {
                        // localStorage có thể bị chặn (chế độ riêng tư) — bỏ qua, chỉ là tiện ích UX
                    }
                }
            } catch (error) {
                console.error('Error:', error)
            } finally {
                setLoading(false)
            }
        }

        loadUser()
    }, [])

    const loginWithGoogle = async () => {
        const supabase = createClient()
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${window.location.origin}/auth/google-callback`,
                scopes:
                    'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.file',
                queryParams: { access_type: 'offline' },
            },
        })

        if (error) {
            console.error(error)
        }
    }

    const logout = async () => {
        const supabase = createClient()
        await supabase.auth.signOut()
        window.location.href = '/'
    }

    const feedbackKey = Object.keys(FEEDBACK_MESSAGES).find((key) => searchParams.get(key))
    const feedback = feedbackKey ? FEEDBACK_MESSAGES[feedbackKey] : null

    const { options: categoryOptions } = useCategories()

    const { data: statsPreview, isLoading: statsLoading } = useQuery({
        queryKey: ['calendar-stats-preview'],
        queryFn: async () => {
            const to = new Date()
            const from = new Date()
            from.setDate(to.getDate() - 7)
            const response = await calendarApi.getStats(from.toISOString(), to.toISOString())
            return response.data.content
        },
        enabled: !!user,
    })

    const { data: upcomingEvents, isLoading: upcomingLoading } = useQuery({
        queryKey: ['calendar-events-upcoming'],
        queryFn: async () => {
            const from = new Date()
            const to = new Date()
            to.setDate(from.getDate() + 14)
            const response = await calendarApi.listEvents(from.toISOString(), to.toISOString())
            return response.data.content
        },
        enabled: !!user,
    })

    if (loading) {
        return (
            <Box
                sx={{
                    display: 'flex',
                    minHeight: '100vh',
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <CircularProgress />
            </Box>
        )
    }

    if (!user) {
        return (
            <Box
                sx={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    minHeight: '100vh',
                    px: 3,
                    textAlign: 'center',
                    overflow: 'hidden',
                    background: 'radial-gradient(120% 100% at 50% 0%, #eaf2fc 0%, #fcfcfb 55%)',
                }}
            >
                {/* Lưới chấm */}
                <Box
                    sx={{
                        position: 'absolute',
                        inset: 0,
                        backgroundImage: 'radial-gradient(#c3c2b7 1px, transparent 1px)',
                        backgroundSize: '26px 26px',
                        opacity: 0.35,
                        maskImage: 'radial-gradient(80% 70% at 50% 30%, #000 40%, transparent 100%)',
                        WebkitMaskImage:
                            'radial-gradient(80% 70% at 50% 30%, #000 40%, transparent 100%)',
                    }}
                />

                <Box
                    sx={{
                        position: 'absolute',
                        top: -120,
                        left: -100,
                        width: 340,
                        height: 340,
                        borderRadius: '50%',
                        bgcolor: '#2a78d6',
                        opacity: 0.08,
                        filter: 'blur(40px)',
                    }}
                />
                <Box
                    sx={{
                        position: 'absolute',
                        bottom: -140,
                        right: -120,
                        width: 380,
                        height: 380,
                        borderRadius: '50%',
                        bgcolor: '#1baf7a',
                        opacity: 0.1,
                        filter: 'blur(50px)',
                    }}
                />
                <Box
                    sx={{
                        position: 'absolute',
                        top: -60,
                        right: -80,
                        width: 260,
                        height: 260,
                        borderRadius: '50%',
                        bgcolor: 'secondary.main',
                        opacity: 0.07,
                        filter: 'blur(35px)',
                    }}
                />
                <Box
                    sx={{
                        position: 'absolute',
                        bottom: -80,
                        left: -60,
                        width: 240,
                        height: 240,
                        borderRadius: '50%',
                        bgcolor: '#2a78d6',
                        opacity: 0.06,
                        filter: 'blur(35px)',
                    }}
                />

                <Box sx={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
                    <AppLogo height={56} />
                    <Typography variant="h6" color="text.secondary" sx={{ maxWidth: 480, mt: 1 }}>
                        Trợ lý quản lý lịch cá nhân qua Discord — đồng bộ Google Calendar, Google Sheet và iPhone.
                    </Typography>
                    <Box sx={{ mt: 2 }}>
                        <GoogleLoginButton onClick={loginWithGoogle} />
                    </Box>
                </Box>
            </Box>
        )
    }

    // A few ms of drift across re-renders is harmless here — this only decides which
    // already-fetched events fall in the "next 7 days" bucket.
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now()
    const in7Days = now + 7 * 24 * 60 * 60 * 1000
    const eventsNext7Days = (upcomingEvents ?? []).filter((e: CalendarEvent) => {
        if (!e.start) return false
        const t = new Date(e.start).getTime()
        return t >= now && t <= in7Days
    })
    const topCategory = statsPreview?.categories?.[0]
    const discordConnected = !!user?.discordUserId
    const discordIdentity = user?.identities?.find((i: { provider?: string }) => i.provider === 'discord')
    const discordAvatarUrl = discordIdentity?.identity_data?.avatar_url ?? discordIdentity?.identity_data?.picture
    const discordUsername =
        discordIdentity?.identity_data?.full_name ??
        discordIdentity?.identity_data?.custom_claims?.global_name ??
        discordIdentity?.identity_data?.name

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'grey.50', display: 'flex', flexDirection: 'column' }}>
            <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
                <Toolbar>
                    <Box
                        sx={{ display: 'flex', alignItems: 'center', flexGrow: 1 }}
                        component={Link}
                        href="/"
                        style={{ textDecoration: 'none' }}
                    >
                        <AppLogo height={26} />
                    </Box>
                    <Button
                        component={Link}
                        href="/calendar"
                        variant="outlined"
                        size="small"
                        startIcon={<CalendarMonthOutlinedIcon fontSize="small" />}
                        sx={{ mr: 2, display: { xs: 'none', sm: 'inline-flex' } }}
                    >
                        Quản lý lịch
                    </Button>
                    <IconButton
                        component={Link}
                        href="/calendar"
                        title="Quản lý lịch"
                        color="primary"
                        sx={{ mr: 1, display: { xs: 'inline-flex', sm: 'none' } }}
                    >
                        <CalendarMonthOutlinedIcon />
                    </IconButton>
                    <Button
                        component={Link}
                        href="/sheets"
                        variant="outlined"
                        size="small"
                        startIcon={<TableChartOutlinedIcon fontSize="small" />}
                        sx={{ mr: 2, display: { xs: 'none', sm: 'inline-flex' } }}
                    >
                        Google Sheet
                    </Button>
                    <IconButton
                        component={Link}
                        href="/sheets"
                        title="Google Sheet"
                        color="primary"
                        sx={{ mr: 1, display: { xs: 'inline-flex', sm: 'none' } }}
                    >
                        <TableChartOutlinedIcon />
                    </IconButton>
                    <Button
                        onClick={() => setGuideOpen(true)}
                        variant="outlined"
                        size="small"
                        startIcon={<HelpOutlineOutlinedIcon fontSize="small" />}
                        sx={{ mr: 2, display: { xs: 'none', sm: 'inline-flex' } }}
                    >
                        Hướng dẫn sử dụng
                    </Button>
                    <IconButton
                        onClick={() => setGuideOpen(true)}
                        title="Hướng dẫn sử dụng"
                        color="primary"
                        sx={{ mr: 1, display: { xs: 'inline-flex', sm: 'none' } }}
                    >
                        <HelpOutlineOutlinedIcon />
                    </IconButton>
                    <AccountMenu
                        email={user.email}
                        avatarUrl={user?.user_metadata?.avatar_url ?? user?.user_metadata?.picture}
                        discordConnected={discordConnected}
                        discordAvatarUrl={discordAvatarUrl}
                        discordUsername={discordUsername}
                        onLogout={logout}
                    />
                </Toolbar>
            </AppBar>

            <UpcomingTicker events={upcomingEvents ?? []} />

            <Container maxWidth="lg" sx={{ py: 4, px: { xs: 2, sm: 3 }, flex: 1 }}>
                <Stack spacing={3}>
                    {feedback && !feedbackDismissed && (
                        <Alert severity={feedback.severity} onClose={() => setFeedbackDismissed(true)}>
                            {feedback.text}
                        </Alert>
                    )}

                    {/* KPI */}
                    <Grid container spacing={2}>
                        <Grid size={{ xs: 12, sm: 4 }}>
                            <StatTile
                                label="Sự kiện 7 ngày tới"
                                value={upcomingLoading ? '…' : String(eventsNext7Days.length)}
                                icon={<CalendarMonthOutlinedIcon fontSize="small" color="action" />}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                            <StatTile
                                label="Giờ tuần qua"
                                value={statsLoading ? '…' : `${statsPreview?.totalHours ?? 0}h`}
                                icon={<ScheduleOutlinedIcon fontSize="small" color="action" />}
                            />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 4 }}>
                            <StatTile
                                label="Nhiều nhất tuần qua"
                                value={
                                    statsLoading
                                        ? '…'
                                        : topCategory
                                          ? resolveCategoryLabel(categoryOptions, topCategory.category) ??
                                            topCategory.category
                                          : '-'
                                }
                                icon={<InsightsOutlinedIcon fontSize="small" color="action" />}
                            />
                        </Grid>
                    </Grid>

                    {/* Nội dung chính */}
                    <Grid container spacing={3}>
                        <Grid size={{ xs: 12, md: 7 }}>
                            <Card variant="outlined" sx={{ height: '100%' }}>
                                <CardContent>
                                    <Stack
                                        direction="row"
                                        sx={{ alignItems: 'center', justifyContent: 'space-between' }}
                                    >
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                                            Sắp tới
                                        </Typography>
                                        <Button component={Link} href="/calendar" size="small">
                                            Xem tất cả
                                        </Button>
                                    </Stack>

                                    {upcomingLoading && (
                                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                                            <CircularProgress size={22} />
                                        </Box>
                                    )}

                                    {!upcomingLoading && (upcomingEvents ?? []).length === 0 && (
                                        <Stack
                                            spacing={1}
                                            sx={{ alignItems: 'center', color: 'text.secondary', py: 4 }}
                                        >
                                            <EventBusyOutlinedIcon fontSize="large" />
                                            <Typography variant="body2">
                                                Không có sự kiện nào trong 14 ngày tới.
                                            </Typography>
                                        </Stack>
                                    )}

                                    <Stack divider={<Box sx={{ borderBottom: 1, borderColor: 'divider' }} />}>
                                        {(upcomingEvents ?? []).slice(0, 5).map((event: CalendarEvent) => {
                                            const categoryColor = resolveCategoryColor(categoryOptions, event.category)
                                            return (
                                            <Stack
                                                key={event.id}
                                                direction="row"
                                                spacing={1.5}
                                                sx={{ alignItems: 'center', py: 1.25 }}
                                            >
                                                <Box
                                                    sx={{
                                                        width: 8,
                                                        height: 8,
                                                        borderRadius: '50%',
                                                        flexShrink: 0,
                                                        bgcolor: categoryColor,
                                                    }}
                                                />
                                                <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                                    <Typography variant="body2" noWrap>
                                                        {event.title}
                                                    </Typography>
                                                    <Typography variant="caption" color="text.secondary">
                                                        {formatEventTime(event.start, event.end)}
                                                    </Typography>
                                                </Box>
                                                {event.category && (
                                                    <Chip
                                                        label={resolveCategoryLabel(categoryOptions, event.category) ?? event.category}
                                                        size="small"
                                                        sx={{
                                                            bgcolor: alpha(categoryColor, 0.15),
                                                            color: categoryColor,
                                                            fontWeight: 600,
                                                        }}
                                                    />
                                                )}
                                            </Stack>
                                            )
                                        })}
                                    </Stack>
                                </CardContent>
                            </Card>
                        </Grid>

                        <Grid size={{ xs: 12, md: 5 }}>
                            <Card variant="outlined" sx={{ height: '100%' }}>
                                <CardContent>
                                    <Stack
                                        direction="row"
                                        sx={{ alignItems: 'center', justifyContent: 'space-between' }}
                                    >
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                                            Phân bổ thời gian
                                        </Typography>
                                        <Button component={Link} href="/stats" size="small">
                                            Chi tiết
                                        </Button>
                                    </Stack>
                                    <Typography variant="caption" color="text.secondary">
                                        7 ngày qua
                                    </Typography>
                                    <Box sx={{ mt: 2 }}>
                                        {statsLoading ? (
                                            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                                                <CircularProgress size={22} />
                                            </Box>
                                        ) : (
                                            <TimeBreakdownBar categories={statsPreview?.categories ?? []} />
                                        )}
                                    </Box>
                                </CardContent>
                            </Card>
                        </Grid>
                    </Grid>
                </Stack>
            </Container>

            <AppFooter />

            <WelcomeSplash
                open={welcomeOpen}
                onDone={() => {
                    setWelcomeOpen(false)
                    setGuideOpen(true)
                }}
            />
            <GuideDialog open={guideOpen} onClose={() => setGuideOpen(false)} />
            <JoinDiscordDialog open={joinDiscordOpen} onClose={() => setJoinDiscordOpen(false)} />
        </Box>
    )
}
