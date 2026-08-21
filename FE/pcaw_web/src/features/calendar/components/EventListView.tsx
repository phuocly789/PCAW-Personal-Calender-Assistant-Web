'use client'

import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Divider from '@mui/material/Divider'
import Typography from '@mui/material/Typography'
import Chip from '@mui/material/Chip'
import { alpha } from '@mui/material/styles'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import EventBusyOutlinedIcon from '@mui/icons-material/EventBusyOutlined'
import { CalendarEvent } from '@/features/calendar/api/calendar.api'
import { useCategories, resolveCategoryColor, resolveCategoryLabel } from '@/features/calendar/hooks/useCategories'
import { isPastEvent } from '@/features/calendar/utils'

interface EventListViewProps {
    events: CalendarEvent[]
    onEventClick: (event: CalendarEvent) => void
}

function formatEventDateTime(event: CalendarEvent) {
    if (!event.start) return ''
    const start = new Date(event.start)
    const dateLabel = start.toLocaleDateString('vi-VN', {
        weekday: 'short',
        day: '2-digit',
        month: '2-digit',
    })
    const startTime = start.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    if (!event.end) return `${dateLabel} · ${startTime}`
    const endTime = new Date(event.end).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    return `${dateLabel} · ${startTime} - ${endTime}`
}

export default function EventListView({ events, onEventClick }: EventListViewProps) {
    const { options: categoryOptions } = useCategories()
    const withStart = events.filter((e) => e.start)
    const upcoming = withStart
        .filter((e) => !isPastEvent(e))
        .sort((a, b) => new Date(a.start!).getTime() - new Date(b.start!).getTime())
    const past = withStart
        .filter((e) => isPastEvent(e))
        .sort((a, b) => new Date(a.start!).getTime() - new Date(b.start!).getTime())

    if (upcoming.length === 0 && past.length === 0) {
        return (
            <Paper variant="outlined" sx={{ borderRadius: 3, py: 6 }}>
                <Stack spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                    <EventBusyOutlinedIcon fontSize="large" />
                    <Typography variant="body2">Không có sự kiện nào trong tháng này.</Typography>
                </Stack>
            </Paper>
        )
    }

    const renderRow = (event: CalendarEvent, past: boolean) => {
        const categoryColor = resolveCategoryColor(categoryOptions, event.category)
        return (
            <Box
                key={event.id}
                onClick={() => onEventClick(event)}
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    px: 2,
                    py: 1.5,
                    opacity: past ? 0.5 : 1,
                    cursor: 'pointer',
                    transition: 'background-color 0.15s ease-in-out',
                    '&:hover': { bgcolor: 'action.hover' },
                }}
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
                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                            {event.title || '(Không tên)'}
                        </Typography>
                        {event.meetLink && !past && (
                            <VideocamOutlinedIcon fontSize="small" color="primary" sx={{ flexShrink: 0 }} />
                        )}
                        {(event.attendees?.length ?? 0) > 0 && (
                            <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', flexShrink: 0 }}>
                                <GroupOutlinedIcon fontSize="small" color="action" />
                                <Typography variant="caption" color="text.secondary">
                                    {event.attendees!.length}
                                </Typography>
                            </Stack>
                        )}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                        {formatEventDateTime(event)}
                    </Typography>
                </Box>
                {event.category && (
                    <Chip
                        label={resolveCategoryLabel(categoryOptions, event.category) ?? event.category}
                        size="small"
                        sx={{ bgcolor: alpha(categoryColor, 0.15), color: categoryColor, fontWeight: 600 }}
                    />
                )}
            </Box>
        )
    }

    return (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
            <Stack divider={<Divider />}>
                {upcoming.map((e) => renderRow(e, false))}
                {past.length > 0 && (
                    <Box sx={{ px: 2, py: 1, bgcolor: 'grey.50' }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                            ĐÃ DIỄN RA
                        </Typography>
                    </Box>
                )}
                {past.map((e) => renderRow(e, true))}
            </Stack>
        </Paper>
    )
}
