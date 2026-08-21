'use client'

import Link from 'next/link'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { alpha } from '@mui/material/styles'
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined'
import { CalendarEvent } from '@/features/calendar/api/calendar.api'
import { useCategories, resolveCategoryColor, resolveCategoryLabel } from '@/features/calendar/hooks/useCategories'

interface UpcomingTickerProps {
    events: CalendarEvent[]
}

const WEEKDAY_LABELS = ['Chủ Nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']

function formatDayLabel(date: Date) {
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)

    if (date.toDateString() === today.toDateString()) return 'Hôm nay'
    if (date.toDateString() === tomorrow.toDateString()) return 'Ngày mai'

    const dayMonth = date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
    return `${WEEKDAY_LABELS[date.getDay()]}, ${dayMonth}`
}

function formatClockTime(iso: string) {
    return new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
}

function formatEventTimeRange(startIso: string, endIso?: string | null) {
    if (!endIso) return formatClockTime(startIso)
    return `${formatClockTime(startIso)} - ${formatClockTime(endIso)}`
}

function formatCountdown(iso: string, nowMs: number) {
    const diffMinutes = Math.round((new Date(iso).getTime() - nowMs) / 60000)
    if (diffMinutes <= 0) return 'đang diễn ra'
    if (diffMinutes < 60) return `còn ${diffMinutes} phút nữa`
    const diffHours = Math.round(diffMinutes / 60)
    if (diffHours < 24) return `còn ${diffHours} giờ nữa`
    return `còn ${Math.round(diffHours / 24)} ngày nữa`
}

export default function UpcomingTicker({ events }: UpcomingTickerProps) {
    const { options: categoryOptions } = useCategories()

    // A few ms of drift across re-renders is harmless — only decides which already-
    // fetched events still count as "upcoming".
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now()
    const upcomingSorted = events
        .filter((e) => e.start && new Date(e.start).getTime() >= now)
        .sort((a, b) => new Date(a.start!).getTime() - new Date(b.start!).getTime())

    const nearestDay = upcomingSorted[0] ? new Date(upcomingSorted[0].start!) : null
    const dayEvents = nearestDay
        ? upcomingSorted.filter((e) => new Date(e.start!).toDateString() === nearestDay.toDateString())
        : []

    if (!nearestDay || dayEvents.length === 0) return null

    // The seamless loop below duplicates this list once and slides by exactly one
    // copy's width. If there are only 1-2 events, that single copy is far narrower
    // than the screen, so most of the 18s cycle is blank and the wrap-around reads as
    // a jarring snap instead of a continuous scroll. Repeating the list first keeps
    // each copy comfortably wider than any realistic viewport.
    const repeatedDayEvents = Array.from({ length: 5 }, () => dayEvents).flat()

    const renderItem = (event: CalendarEvent, key: string, ariaHidden?: boolean) => (
        <Box
            key={key}
            aria-hidden={ariaHidden || undefined}
            sx={{ display: 'inline-flex', alignItems: 'center', mx: 3, whiteSpace: 'nowrap', flexShrink: 0 }}
        >
            <Box
                component="span"
                sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    display: 'inline-block',
                    mr: 1,
                    flexShrink: 0,
                    bgcolor: resolveCategoryColor(categoryOptions, event.category),
                }}
            />
            {event.category && (
                <Typography variant="body2" component="span" sx={{ mr: 1, color: 'text.secondary' }}>
                    {resolveCategoryLabel(categoryOptions, event.category) ?? event.category} ·
                </Typography>
            )}
            <Typography variant="body2" component="span" sx={{ fontWeight: 700 }}>
                {event.title}
            </Typography>
            <Typography variant="body2" component="span" sx={{ ml: 1, color: 'text.secondary' }}>
                · {formatEventTimeRange(event.start!, event.end)} · {formatCountdown(event.start!, now)}
            </Typography>
        </Box>
    )

    return (
        <Box
            component={Link}
            href="/calendar"
            sx={{
                display: 'flex',
                alignItems: 'center',
                textDecoration: 'none',
                color: 'inherit',
                bgcolor: (theme) => alpha(theme.palette.primary.main, 0.06),
                borderBottom: 1,
                borderColor: 'divider',
                overflow: 'hidden',
                py: 1.25,
                px: 2,
                gap: 1.5,
                '&:hover .pcaw-ticker-track': { animationPlayState: 'paused' },
            }}
        >
            <NotificationsActiveOutlinedIcon color="primary" fontSize="small" sx={{ flexShrink: 0 }} />
            <Typography
                variant="body2"
                sx={{ fontWeight: 700, flexShrink: 0, textTransform: 'capitalize' }}
            >
                {formatDayLabel(nearestDay)}
            </Typography>
            <Box sx={{ width: '1px', alignSelf: 'stretch', bgcolor: 'divider', flexShrink: 0 }} />
            <Box sx={{ overflow: 'hidden', flex: '1 1 0%', minWidth: 0 }}>
                <Box
                    className="pcaw-ticker-track"
                    sx={{
                        display: 'flex',
                        flexWrap: 'nowrap',
                        width: 'max-content',
                        animation: 'pcaw-ticker-scroll 45s linear infinite',
                        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                        '@keyframes pcaw-ticker-scroll': {
                            from: { transform: 'translateX(0)' },
                            to: { transform: 'translateX(-50%)' },
                        },
                    }}
                >
                    {repeatedDayEvents.map((e, i) => renderItem(e, `${e.id}-${i}-a`))}
                    {repeatedDayEvents.map((e, i) => renderItem(e, `${e.id}-${i}-b`, true))}
                </Box>
            </Box>
        </Box>
    )
}
