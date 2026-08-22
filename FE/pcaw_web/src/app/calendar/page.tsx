'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    calendarApi,
    CalendarEvent,
    CalendarEventInput,
} from '@/features/calendar/api/calendar.api'
import EventFormDialog from '@/features/calendar/components/EventFormDialog'
import DeleteEventDialog from '@/features/calendar/components/DeleteEventDialog'
import CalendarGrid, { CalendarView } from '@/features/calendar/components/CalendarGrid'
import EventListView from '@/features/calendar/components/EventListView'
import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'
import Snackbar from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import IconButton from '@mui/material/IconButton'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import AppLogo from '@/components/icons/AppLogo'
import AppFooter from '@/components/AppFooter'

const VIEW_OPTIONS: { value: CalendarView; label: string }[] = [
    { value: 'month-grid', label: 'Tháng' },
    { value: 'week', label: 'Tuần' },
    { value: 'day', label: 'Ngày' },
    { value: 'list', label: 'Danh sách' },
]

function shiftAnchorDate(date: Date, view: CalendarView, direction: 1 | -1) {
    const next = new Date(date)
    // "list" is Schedule-X's month-agenda view under the hood (same range/paging as
    // month-grid, just rendered as a list) — must step by month too, or Prev/Next can
    // silently do nothing while still inside the same month.
    if (view === 'month-grid' || view === 'list') {
        next.setMonth(next.getMonth() + direction)
    } else if (view === 'day') {
        next.setDate(next.getDate() + direction)
    } else {
        next.setDate(next.getDate() + direction * 7)
    }
    return next
}

function startOfWeek(date: Date) {
    const isoDay = date.getDay() === 0 ? 7 : date.getDay()
    const monday = new Date(date)
    monday.setDate(date.getDate() - (isoDay - 1))
    return monday
}

function formatTitle(view: CalendarView, date: Date) {
    if (view === 'month-grid' || view === 'list') {
        return new Intl.DateTimeFormat('vi-VN', { month: 'long', year: 'numeric' }).format(date)
    }
    if (view === 'day') {
        return new Intl.DateTimeFormat('vi-VN', {
            weekday: 'long',
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        }).format(date)
    }
    const monday = startOfWeek(date)
    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)
    const fmt = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' })
    return `${fmt.format(monday)} - ${fmt.format(sunday)}`
}

export default function CalendarPage() {
    const queryClient = useQueryClient()

    const [formOpen, setFormOpen] = useState(false)
    const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null)
    const [deletingEvent, setDeletingEvent] = useState<CalendarEvent | null>(null)
    const [defaultRange, setDefaultRange] = useState<{ start: Date; end: Date } | null>(null)

    const [view, setView] = useState<CalendarView>('month-grid')
    const [anchorDate, setAnchorDate] = useState(new Date())
    const [visibleRange, setVisibleRange] = useState<{ from: string; to: string } | null>(null)
    const [snackbar, setSnackbar] = useState<{
        message: string
        severity: 'success' | 'info'
        meetLink?: string
    } | null>(null)

    // The "Danh sách" view doesn't mount CalendarGrid (so Schedule-X never reports a
    // range for it) — compute the fetch range for it directly from the anchor month.
    useEffect(() => {
        if (view !== 'list') return
        const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1)
        const end = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0, 23, 59, 59)
        // Mirrors CalendarGrid's own onRangeChange callback for the other views —
        // there's no prop this can be derived from during render.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setVisibleRange({ from: start.toISOString(), to: end.toISOString() })
    }, [view, anchorDate])

    const { data, isLoading, isError } = useQuery({
        queryKey: ['calendar-events', visibleRange?.from, visibleRange?.to],
        queryFn: async () => {
            const response = await calendarApi.listEvents(visibleRange!.from, visibleRange!.to)
            return response.data.content
        },
        enabled: !!visibleRange,
    })

    const createMutation = useMutation({
        mutationFn: (input: CalendarEventInput) => calendarApi.createEvent(input),
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
            setFormOpen(false)
            if (response.data.content.meetLink) {
                setSnackbar({
                    message: 'Đã tạo Google Meet cho sự kiện.',
                    severity: 'success',
                    meetLink: response.data.content.meetLink,
                })
            }
        },
    })

    const updateMutation = useMutation({
        mutationFn: ({ id, input }: { id: string; input: CalendarEventInput }) =>
            calendarApi.updateEvent(id, input),
        onSuccess: (response) => {
            queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
            setFormOpen(false)
            setEditingEvent(null)
            if (response.data.content.meetLink) {
                setSnackbar({
                    message: 'Đã tạo Google Meet cho sự kiện.',
                    severity: 'success',
                    meetLink: response.data.content.meetLink,
                })
            }
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => calendarApi.deleteEvent(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['calendar-events'] })
            setDeletingEvent(null)
            setFormOpen(false)
        },
    })

    const openCreateForm = (start?: Date, end?: Date) => {
        setEditingEvent(null)
        setDefaultRange(start && end ? { start, end } : null)
        setFormOpen(true)
    }

    const openEditForm = (event: CalendarEvent) => {
        // Past events still open for viewing — EventFormDialog itself locks the
        // inputs/save button when the event is in the past.
        setEditingEvent(event)
        setDefaultRange(null)
        setFormOpen(true)
    }

    const handleFormSubmit = async (input: CalendarEventInput) => {
        if (editingEvent) {
            await updateMutation.mutateAsync({ id: editingEvent.id, input })
        } else {
            await createMutation.mutateAsync(input)
        }
    }

    const events = data ?? []

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'grey.50', display: 'flex', flexDirection: 'column' }}>
            <AppBar
                position="static"
                color="default"
                elevation={0}
                sx={{ borderBottom: 1, borderColor: 'divider' }}
            >
                <Toolbar sx={{ flexWrap: 'wrap', gap: 1, py: 1 }}>
                    <IconButton component={Link} href="/" title="Về trang chủ" sx={{ mr: 1 }}>
                        <ArrowBackIcon />
                    </IconButton>
                    <Box sx={{ display: { xs: 'none', sm: 'flex' }, mr: 1 }}>
                        <AppLogo height={22} />
                    </Box>
                    <Typography variant="h6" component="div" sx={{ fontWeight: 700, mr: 2 }}>
                        Quản lý lịch
                    </Typography>
                    <Box sx={{ flexGrow: 1 }} />
                    <Button variant="contained" onClick={() => openCreateForm()}>
                        Tạo sự kiện
                    </Button>
                </Toolbar>
            </AppBar>

            <Container maxWidth="lg" sx={{ py: 3, flex: 1 }}>
                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 2 }}
                >
                    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                        <Paper
                            variant="outlined"
                            sx={{ display: 'flex', alignItems: 'center', borderRadius: 999, border: 'none', boxShadow: '0 1px 2px rgba(16,24,40,0.04), 0 1px 6px rgba(16,24,40,0.06)', p: 0.5 }}
                        >
                            <IconButton
                                size="small"
                                onClick={() => setAnchorDate((d) => shiftAnchorDate(d, view, -1))}
                            >
                                <ChevronLeftIcon fontSize="small" />
                            </IconButton>
                            <Button
                                size="small"
                                onClick={() => setAnchorDate(new Date())}
                                sx={{ borderRadius: 999, px: 1.5, minWidth: 0 }}
                            >
                                Hôm nay
                            </Button>
                            <IconButton
                                size="small"
                                onClick={() => setAnchorDate((d) => shiftAnchorDate(d, view, 1))}
                            >
                                <ChevronRightIcon fontSize="small" />
                            </IconButton>
                        </Paper>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700, textTransform: 'capitalize' }}>
                            {formatTitle(view, anchorDate)}
                        </Typography>
                    </Stack>

                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={view}
                        onChange={(_, next) => next && setView(next)}
                        sx={{
                            alignSelf: { xs: 'stretch', sm: 'auto' },
                            bgcolor: 'grey.100',
                            borderRadius: 999,
                            p: 0.5,
                            gap: 0.5,
                            '& .MuiToggleButtonGroup-grouped': {
                                border: 'none',
                                borderRadius: '999px !important',
                                mx: 0,
                                px: 1.75,
                                textTransform: 'none',
                                fontWeight: 600,
                                color: 'text.secondary',
                                '&.Mui-selected': {
                                    bgcolor: 'primary.main',
                                    color: 'primary.contrastText',
                                    boxShadow: '0 1px 2px rgba(16,24,40,0.08)',
                                },
                                '&.Mui-selected:hover': {
                                    bgcolor: 'primary.dark',
                                },
                            },
                        }}
                    >
                        {VIEW_OPTIONS.map((opt) => (
                            <ToggleButton key={opt.value} value={opt.value} sx={{ flex: { xs: 1, sm: 'unset' } }}>
                                {opt.label}
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>
                </Stack>

                {isError && (
                    <Alert severity="error" sx={{ mb: 2 }}>
                        Không tải được danh sách sự kiện.
                    </Alert>
                )}

                <Box sx={{ position: 'relative' }}>
                    {isLoading && (
                        <Box
                            sx={{
                                position: 'absolute',
                                inset: 0,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                bgcolor: 'rgba(255,255,255,0.6)',
                                zIndex: 1,
                                borderRadius: 2,
                            }}
                        >
                            <CircularProgress />
                        </Box>
                    )}
                    {view === 'list' ? (
                        <EventListView events={events} onEventClick={openEditForm} />
                    ) : (
                        <CalendarGrid
                            events={events}
                            view={view}
                            anchorDate={anchorDate}
                            onRangeChange={(from, to) => setVisibleRange({ from, to })}
                            onCreateRequest={openCreateForm}
                            onEventClick={openEditForm}
                        />
                    )}
                </Box>
            </Container>

            <AppFooter />

            <EventFormDialog
                open={formOpen}
                initialEvent={editingEvent}
                defaultStart={defaultRange?.start}
                defaultEnd={defaultRange?.end}
                onClose={() => setFormOpen(false)}
                onSubmit={handleFormSubmit}
                onDelete={editingEvent ? () => setDeletingEvent(editingEvent) : undefined}
            />

            <DeleteEventDialog
                open={!!deletingEvent}
                eventTitle={deletingEvent?.title}
                loading={deleteMutation.isPending}
                onClose={() => setDeletingEvent(null)}
                onConfirm={() => deletingEvent && deleteMutation.mutate(deletingEvent.id)}
            />

            <Snackbar
                open={!!snackbar}
                autoHideDuration={snackbar?.severity === 'success' ? 10000 : 4000}
                onClose={() => setSnackbar(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            >
                <Alert
                    severity={snackbar?.severity ?? 'info'}
                    variant="filled"
                    onClose={() => setSnackbar(null)}
                    icon={snackbar?.meetLink ? <VideocamOutlinedIcon fontSize="inherit" /> : undefined}
                    action={
                        snackbar?.meetLink ? (
                            <Button
                                component="a"
                                href={snackbar.meetLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                color="inherit"
                                size="small"
                                onClick={() => setSnackbar(null)}
                            >
                                Mở Meet
                            </Button>
                        ) : undefined
                    }
                >
                    {snackbar?.message}
                </Alert>
            </Snackbar>
        </Box>
    )
}
