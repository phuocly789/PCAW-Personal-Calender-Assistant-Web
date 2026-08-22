'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { BarChart } from '@mui/x-charts/BarChart'
import { calendarApi } from '@/features/calendar/api/calendar.api'
import TimeBreakdownBar from '@/features/calendar/components/TimeBreakdownBar'
import {
    CATEGORY_LABELS,
    CATEGORY_CHART_COLORS,
    SOURCE_LABELS,
    SOURCE_COLORS,
    UNCATEGORIZED_COLOR,
} from '@/features/calendar/constants'
import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import IconButton from '@mui/material/IconButton'
import Container from '@mui/material/Container'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Grid from '@mui/material/Grid'
import Button from '@mui/material/Button'
import ButtonGroup from '@mui/material/ButtonGroup'
import TextField from '@mui/material/TextField'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'
import Table from '@mui/material/Table'
import TableHead from '@mui/material/TableHead'
import TableBody from '@mui/material/TableBody'
import TableRow from '@mui/material/TableRow'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import Paper from '@mui/material/Paper'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import AppLogo from '@/components/icons/AppLogo'
import AppFooter from '@/components/AppFooter'

type PresetKey = '7d' | '30d' | 'month' | 'custom'

function toDateInputValue(date: Date) {
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function presetRange(preset: Exclude<PresetKey, 'custom'>) {
    const to = new Date()
    const from = new Date()

    if (preset === '7d') {
        from.setDate(to.getDate() - 7)
    } else if (preset === '30d') {
        from.setDate(to.getDate() - 30)
    } else {
        from.setDate(1)
    }

    return { from: toDateInputValue(from), to: toDateInputValue(to) }
}

// Trục ngày cho biểu đồ xu hướng cần đủ mọi ngày trong khoảng đã chọn — kể cả ngày
// không có sự kiện (0h) — để không bị hụt cột trên trục thời gian.
function buildDailySeries(fromStr: string, toStr: string, daily: { date: string; totalHours: number }[]) {
    const hoursByDay = new Map(daily.map((d) => [d.date.slice(0, 10), d.totalHours]))
    const days: { key: string; label: string; hours: number }[] = []
    const cursor = new Date(`${fromStr}T00:00:00`)
    const end = new Date(`${toStr}T00:00:00`)

    while (cursor <= end) {
        const key = toDateInputValue(cursor)
        days.push({
            key,
            label: `${String(cursor.getDate()).padStart(2, '0')}/${String(cursor.getMonth() + 1).padStart(2, '0')}`,
            hours: hoursByDay.get(key) ?? 0,
        })
        cursor.setDate(cursor.getDate() + 1)
    }

    return days
}

export default function StatsPage() {
    const [preset, setPreset] = useState<PresetKey>('30d')
    const [range, setRange] = useState(presetRange('30d'))

    const selectPreset = (key: Exclude<PresetKey, 'custom'>) => {
        setPreset(key)
        setRange(presetRange(key))
    }

    const setCustomFrom = (value: string) => {
        setPreset('custom')
        setRange((r) => ({ ...r, from: value }))
    }

    const setCustomTo = (value: string) => {
        setPreset('custom')
        setRange((r) => ({ ...r, to: value }))
    }

    const rangeInvalid = range.from > range.to

    const { data, isLoading, isError } = useQuery({
        queryKey: ['calendar-stats', range.from, range.to],
        queryFn: async () => {
            const fromIso = new Date(`${range.from}T00:00:00`).toISOString()
            const toIso = new Date(`${range.to}T23:59:59`).toISOString()
            const response = await calendarApi.getStats(fromIso, toIso)
            return response.data.content
        },
        enabled: !rangeInvalid,
    })

    const categories = data?.categories ?? []
    const sources = data?.sources ?? []
    const daily = useMemo(
        () => buildDailySeries(range.from, range.to, data?.daily ?? []),
        [range.from, range.to, data?.daily]
    )
    const topCategory = categories[0]
    const busiestDay = daily.reduce(
        (max, d) => (d.hours > (max?.hours ?? 0) ? d : max),
        null as (typeof daily)[number] | null
    )
    const dayCount = daily.length || 1
    const avgHoursPerDay = data ? Math.round((data.totalHours / dayCount) * 10) / 10 : 0

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'grey.50', display: 'flex', flexDirection: 'column' }}>
            <AppBar
                position="static"
                color="default"
                elevation={0}
                sx={{ borderBottom: 1, borderColor: 'divider' }}
            >
                <Toolbar>
                    <IconButton component={Link} href="/" title="Về trang chủ" sx={{ mr: 1 }}>
                        <ArrowBackIcon />
                    </IconButton>
                    <Box sx={{ display: { xs: 'none', sm: 'flex' }, mr: 1 }}>
                        <AppLogo height={22} />
                    </Box>
                    <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 700 }}>
                        Thống kê thời gian
                    </Typography>
                </Toolbar>
            </AppBar>

            <Container maxWidth="md" sx={{ py: 4, flex: 1 }}>
                <Stack spacing={3}>
                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={2}
                        sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between' }}
                    >
                        <ButtonGroup size="small" variant="outlined">
                            <Button
                                variant={preset === '7d' ? 'contained' : 'outlined'}
                                onClick={() => selectPreset('7d')}
                            >
                                7 ngày qua
                            </Button>
                            <Button
                                variant={preset === '30d' ? 'contained' : 'outlined'}
                                onClick={() => selectPreset('30d')}
                            >
                                30 ngày qua
                            </Button>
                            <Button
                                variant={preset === 'month' ? 'contained' : 'outlined'}
                                onClick={() => selectPreset('month')}
                            >
                                Tháng này
                            </Button>
                        </ButtonGroup>

                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                            <TextField
                                label="Từ ngày"
                                type="date"
                                size="small"
                                value={range.from}
                                onChange={(e) => setCustomFrom(e.target.value)}
                                error={rangeInvalid}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                            <TextField
                                label="Đến ngày"
                                type="date"
                                size="small"
                                value={range.to}
                                onChange={(e) => setCustomTo(e.target.value)}
                                error={rangeInvalid}
                                slotProps={{ inputLabel: { shrink: true } }}
                            />
                        </Stack>
                    </Stack>

                    {rangeInvalid && (
                        <Alert severity="error">&quot;Đến ngày&quot; phải sau &quot;Từ ngày&quot;.</Alert>
                    )}

                    {isLoading && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                            <CircularProgress />
                        </Box>
                    )}

                    {isError && <Alert severity="error">Không tải được thống kê.</Alert>}

                    {!isLoading && !isError && data && (
                        <>
                            <Grid container spacing={2}>
                                <Grid size={{ xs: 6, sm: 4 }}>
                                    <Card variant="outlined">
                                        <CardContent>
                                            <Typography variant="body2" color="text.secondary">
                                                Tổng thời gian
                                            </Typography>
                                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                                {data.totalHours}h
                                            </Typography>
                                        </CardContent>
                                    </Card>
                                </Grid>
                                <Grid size={{ xs: 6, sm: 4 }}>
                                    <Card variant="outlined">
                                        <CardContent>
                                            <Typography variant="body2" color="text.secondary">
                                                Số sự kiện
                                            </Typography>
                                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                                {data.totalEvents}
                                            </Typography>
                                        </CardContent>
                                    </Card>
                                </Grid>
                                <Grid size={{ xs: 6, sm: 4 }}>
                                    <Card variant="outlined">
                                        <CardContent>
                                            <Typography variant="body2" color="text.secondary">
                                                Trung bình/ngày
                                            </Typography>
                                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                                {avgHoursPerDay}h
                                            </Typography>
                                        </CardContent>
                                    </Card>
                                </Grid>
                                <Grid size={{ xs: 6, sm: 4 }}>
                                    <Card variant="outlined">
                                        <CardContent>
                                            <Typography variant="body2" color="text.secondary">
                                                Ngày bận rộn nhất
                                            </Typography>
                                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                                {busiestDay && busiestDay.hours > 0 ? busiestDay.label : '-'}
                                            </Typography>
                                        </CardContent>
                                    </Card>
                                </Grid>
                                <Grid size={{ xs: 12, sm: 4 }}>
                                    <Card variant="outlined">
                                        <CardContent>
                                            <Typography variant="body2" color="text.secondary">
                                                Loại nhiều nhất
                                            </Typography>
                                            <Typography variant="h5" sx={{ fontWeight: 700 }}>
                                                {topCategory
                                                    ? CATEGORY_LABELS[topCategory.category] ?? topCategory.category
                                                    : '-'}
                                            </Typography>
                                        </CardContent>
                                    </Card>
                                </Grid>
                            </Grid>

                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }} gutterBottom>
                                        Xu hướng theo ngày
                                    </Typography>
                                    {daily.every((d) => d.hours === 0) ? (
                                        <Typography variant="body2" color="text.secondary">
                                            Không có sự kiện nào có giờ cụ thể trong khoảng thời gian đã chọn.
                                        </Typography>
                                    ) : (
                                        <BarChart
                                            height={260}
                                            series={[
                                                {
                                                    data: daily.map((d) => d.hours),
                                                    label: 'Giờ',
                                                    color: '#2a78d6',
                                                    valueFormatter: (v) => `${v ?? 0}h`,
                                                },
                                            ]}
                                            xAxis={[
                                                {
                                                    data: daily.map((d) => d.label),
                                                    scaleType: 'band',
                                                    id: 'day-axis',
                                                },
                                            ]}
                                            yAxis={[{ label: 'Giờ' }]}
                                            hideLegend
                                            grid={{ horizontal: true }}
                                            margin={{ left: 48, right: 16, top: 16, bottom: 32 }}
                                        />
                                    )}
                                </CardContent>
                            </Card>

                            <Card variant="outlined">
                                <CardContent>
                                    <Typography variant="subtitle1" sx={{ fontWeight: 600 }} gutterBottom>
                                        Phân bổ theo loại hoạt động
                                    </Typography>
                                    <Box sx={{ mt: 2 }}>
                                        <TimeBreakdownBar categories={categories} />
                                    </Box>
                                </CardContent>
                            </Card>

                            <TableContainer component={Paper} variant="outlined">
                                <Table size="small">
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Loại</TableCell>
                                            <TableCell align="right">Giờ</TableCell>
                                            <TableCell align="right">Tỉ lệ</TableCell>
                                            <TableCell align="right">Số sự kiện</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {categories.length === 0 && (
                                            <TableRow>
                                                <TableCell colSpan={4} align="center">
                                                    Chưa có dữ liệu.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                        {categories.map((c) => (
                                            <TableRow key={c.category}>
                                                <TableCell>
                                                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                                                        <Box
                                                            sx={{
                                                                width: 10,
                                                                height: 10,
                                                                borderRadius: '2px',
                                                                bgcolor:
                                                                    CATEGORY_CHART_COLORS[c.category] ??
                                                                    UNCATEGORIZED_COLOR,
                                                            }}
                                                        />
                                                        <span>{CATEGORY_LABELS[c.category] ?? c.category}</span>
                                                    </Stack>
                                                </TableCell>
                                                <TableCell align="right">{c.totalHours}</TableCell>
                                                <TableCell align="right">{c.percentage}%</TableCell>
                                                <TableCell align="right">{c.eventCount}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>

                            {sources.length > 0 && (
                                <Card variant="outlined">
                                    <CardContent>
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600 }} gutterBottom>
                                            Theo nguồn tạo lịch
                                        </Typography>
                                        <Stack direction="row" spacing={2.5} sx={{ flexWrap: 'wrap', mt: 1 }}>
                                            {sources.map((s) => (
                                                <Stack
                                                    key={s.source}
                                                    direction="row"
                                                    spacing={0.75}
                                                    sx={{ alignItems: 'center' }}
                                                >
                                                    <Box
                                                        sx={{
                                                            width: 10,
                                                            height: 10,
                                                            borderRadius: '2px',
                                                            bgcolor: SOURCE_COLORS[s.source] ?? UNCATEGORIZED_COLOR,
                                                            flexShrink: 0,
                                                        }}
                                                    />
                                                    <Typography variant="body2">
                                                        {SOURCE_LABELS[s.source] ?? s.source} — {s.totalHours}h (
                                                        {s.eventCount} sự kiện)
                                                    </Typography>
                                                </Stack>
                                            ))}
                                        </Stack>
                                    </CardContent>
                                </Card>
                            )}
                        </>
                    )}
                </Stack>
            </Container>

            <AppFooter />
        </Box>
    )
}
