'use client'

import 'temporal-polyfill/global'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNextCalendarApp, ScheduleXCalendar } from '@schedule-x/react'
import {
    createViewDay,
    createViewWeek,
    createViewMonthGrid,
    createViewList,
    CalendarEvent as SxCalendarEvent,
    CalendarType,
} from '@schedule-x/calendar'
import { createCalendarControlsPlugin } from '@schedule-x/calendar-controls'
import { alpha, useTheme } from '@mui/material/styles'
import Box from '@mui/material/Box'
import { CalendarEvent } from '@/features/calendar/api/calendar.api'
import { UNCATEGORIZED_COLOR } from '@/features/calendar/constants'
import { useCategories } from '@/features/calendar/hooks/useCategories'

const TIME_ZONE = 'Asia/Ho_Chi_Minh'
const UNCATEGORIZED_KEY = 'khac'

export type CalendarView = 'day' | 'week' | 'month-grid' | 'list'

interface CalendarGridProps {
    events: CalendarEvent[]
    view: CalendarView
    anchorDate: Date
    onRangeChange: (fromIso: string, toIso: string) => void
    onCreateRequest: (start: Date, end: Date) => void
    onEventClick: (event: CalendarEvent) => void
}

function toPlainDate(date: Date) {
    return Temporal.PlainDate.from({
        year: date.getFullYear(),
        month: date.getMonth() + 1,
        day: date.getDate(),
    })
}

function zonedDateTimeToDate(zdt: Temporal.ZonedDateTime) {
    return new Date(zdt.epochMilliseconds)
}

function plainDateToDate(date: Temporal.PlainDate, hour: number) {
    const zdt = date.toZonedDateTime(TIME_ZONE).add({ hours: hour })
    return new Date(zdt.epochMilliseconds)
}

function toSxEvents(events: CalendarEvent[], knownCategoryKeys: Set<string>): SxCalendarEvent[] {
    return events
        .filter((e) => e.start && e.end)
        .map((e) => ({
            id: e.id,
            title: e.title || '(Không tên)',
            start: Temporal.Instant.from(e.start!).toZonedDateTimeISO(TIME_ZONE),
            end: Temporal.Instant.from(e.end!).toZonedDateTimeISO(TIME_ZONE),
            calendarId: e.category && knownCategoryKeys.has(e.category) ? e.category : UNCATEGORIZED_KEY,
            description: e.meetLink ? 'Có Google Meet' : undefined,
        }))
}

export default function CalendarGrid({
    events,
    view,
    anchorDate,
    onRangeChange,
    onCreateRequest,
    onEventClick,
}: CalendarGridProps) {
    const theme = useTheme()
    const [controls] = useState(() => createCalendarControlsPlugin())

    // useNextCalendarApp only reads its config once, at creation — the callbacks below
    // would otherwise permanently close over that first render's `events`/props (e.g.
    // `events` is still [] before the first fetch resolves, so onEventClick could never
    // find anything to match). Refs keep every callback reading the latest value.
    const eventsRef = useRef(events)
    const onRangeChangeRef = useRef(onRangeChange)
    const onCreateRequestRef = useRef(onCreateRequest)
    const onEventClickRef = useRef(onEventClick)
    useEffect(() => {
        eventsRef.current = events
        onRangeChangeRef.current = onRangeChange
        onCreateRequestRef.current = onCreateRequest
        onEventClickRef.current = onEventClick
    })

    const { options: categoryOptions } = useCategories()

    const calendars = useMemo(() => {
        const result: Record<string, CalendarType> = {}
        for (const opt of categoryOptions) {
            result[opt.key] = {
                colorName: opt.key,
                lightColors: { main: opt.color, container: alpha(opt.color, 0.16), onContainer: opt.color },
            }
        }
        result[UNCATEGORIZED_KEY] = result[UNCATEGORIZED_KEY] ?? {
            colorName: UNCATEGORIZED_KEY,
            lightColors: {
                main: UNCATEGORIZED_COLOR,
                container: alpha(UNCATEGORIZED_COLOR, 0.16),
                onContainer: UNCATEGORIZED_COLOR,
            },
        }
        return result
    }, [categoryOptions])

    const knownCategoryKeys = useMemo(() => new Set(categoryOptions.map((o) => o.key)), [categoryOptions])

    const calendarApp = useNextCalendarApp(
        {
            views: [createViewMonthGrid(), createViewWeek(), createViewDay(), createViewList()],
            defaultView: view,
            selectedDate: toPlainDate(anchorDate),
            locale: 'vi-VN',
            // Defaults to UTC otherwise — events were fed in as Vietnam-local
            // ZonedDateTimes but the grid would still render/position them by UTC,
            // showing times shifted from what was actually set.
            timezone: TIME_ZONE,
            firstDayOfWeek: 1,
            isDark: false,
            calendars,
            events: toSxEvents(events, knownCategoryKeys),
            callbacks: {
                onRangeUpdate(range) {
                    onRangeChangeRef.current(
                        zonedDateTimeToDate(range.start).toISOString(),
                        zonedDateTimeToDate(range.end).toISOString()
                    )
                },
                onClickDate(date) {
                    const start = plainDateToDate(date, 9)
                    onCreateRequestRef.current(start, new Date(start.getTime() + 60 * 60 * 1000))
                },
                onClickDateTime(dateTime) {
                    const start = zonedDateTimeToDate(dateTime)
                    onCreateRequestRef.current(start, new Date(start.getTime() + 60 * 60 * 1000))
                },
                onEventClick(sxEvent) {
                    const original = eventsRef.current.find((e) => e.id === sxEvent.id)
                    if (original) onEventClickRef.current(original)
                },
            },
        },
        [controls]
    )

    // useNextCalendarApp only reads its config on first mount — keep the running
    // instance in sync with props that change afterwards via the imperative APIs.
    useEffect(() => {
        if (!calendarApp) return
        calendarApp.events.set(toSxEvents(events, knownCategoryKeys))
    }, [calendarApp, events, knownCategoryKeys])

    // Same story for calendars (category color definitions) — a newly-created custom
    // category needs to reach the already-mounted grid via the controls plugin.
    useEffect(() => {
        controls.setCalendars(calendars)
    }, [controls, calendars])

    // onRangeUpdate only fires on an actual range CHANGE, not on the initial render, so
    // without this the very first month never triggers a fetch until the user navigates
    // away and back. Read the range straight from the controls plugin once the calendar
    // has mounted (its own render effect — a child of this component — always runs first).
    useEffect(() => {
        if (!calendarApp) return
        const range = controls.getRange()
        if (range) {
            onRangeChangeRef.current(
                zonedDateTimeToDate(range.start).toISOString(),
                zonedDateTimeToDate(range.end).toISOString()
            )
        }
    }, [calendarApp, controls])

    useEffect(() => {
        controls.setView(view)
    }, [controls, view])

    useEffect(() => {
        controls.setDate(toPlainDate(anchorDate))
    }, [controls, anchorDate])

    return (
        <Box
            sx={{
                bgcolor: 'background.paper',
                borderRadius: 3,
                border: 'none',
                boxShadow: '0 1px 2px rgba(16,24,40,0.04), 0 1px 6px rgba(16,24,40,0.06)',
                overflow: 'hidden',
                // Our own MUI toolbar above already covers today/prev/next/view — the
                // library's built-in header would just duplicate it.
                '& .sx__calendar-header': { display: 'none' },
                '--sx-color-primary': theme.palette.primary.main,
                '--sx-color-on-primary': theme.palette.primary.contrastText,
                '--sx-color-primary-container': alpha(theme.palette.primary.main, 0.12),
                '--sx-color-on-primary-container': theme.palette.primary.dark,
                '--sx-color-surface-tint': theme.palette.primary.main,
                '--sx-color-on-surface': theme.palette.text.primary,
                '--sx-color-on-background': theme.palette.text.primary,
                '--sx-color-neutral': theme.palette.text.secondary,
                '--sx-color-neutral-variant': theme.palette.text.secondary,
                // Notion Calendar/Cron-style airy grid: near-invisible dividers instead
                // of solid table borders, plus softer, larger corner rounding.
                '--sx-color-outline': alpha(theme.palette.text.primary, 0.08),
                '--sx-color-outline-variant': alpha(theme.palette.text.primary, 0.06),
                '--sx-color-surface': theme.palette.background.paper,
                '--sx-color-background': theme.palette.background.paper,
                '--sx-color-surface-container': theme.palette.grey[50],
                '--sx-color-surface-container-low': theme.palette.grey[50],
                '--sx-color-surface-container-high': theme.palette.grey[100],
                '--sx-rounding-extra-small': '8px',
                '--sx-rounding-small': '10px',
                fontFamily: theme.typography.fontFamily,
                '& .sx-react-calendar-wrapper': { fontFamily: theme.typography.fontFamily },
                '& .sx__month-grid-day': {
                    padding: '10px 4px',
                    transition: 'background-color 0.15s ease-in-out',
                },
                '& .sx__month-grid-day:hover': {
                    bgcolor: alpha(theme.palette.text.primary, 0.02),
                    cursor: 'pointer',
                },
                '& .sx__month-grid-day:has(.sx__is-today)': {
                    bgcolor: alpha(theme.palette.primary.main, 0.04),
                },
                '& .sx__month-grid-day__header': {
                    gap: '8px',
                },
                // Schedule-X only renders the weekday label ("Thứ 2"...) inside the
                // first week's cells (no separate header row) — a bottom border on it,
                // spanning the full cell width, is what reads as a divider under the
                // weekday row. Its own width:100% keeps it centered regardless of the
                // parent's align-items, so the (fixed-width) date circle below it stays
                // centered too.
                '& .sx__month-grid-day__header-day-name': {
                    display: 'block',
                    width: '100%',
                    textAlign: 'center',
                    paddingBottom: '10px',
                    marginBottom: '4px',
                    lineHeight: 1.6,
                    fontWeight: 700,
                    fontSize: '12px',
                    letterSpacing: '0.06em',
                    color: theme.palette.text.secondary,
                    borderBottom: `2px solid ${alpha(theme.palette.text.primary, 0.16)}`,
                },
                // Dim padding days that belong to the previous/next month.
                '& .sx__month-grid-day.is-leading-or-trailing .sx__month-grid-day__header-date': {
                    color: alpha(theme.palette.text.primary, 0.35),
                },
                '& .sx__month-grid-day.is-leading-or-trailing .sx__month-grid-day__header-day-name': {
                    color: alpha(theme.palette.text.secondary, 0.5),
                },
                '& .sx__month-grid-event': {
                    fontWeight: 600,
                    cursor: 'pointer',
                },
                minHeight: 600,
            }}
        >
            <ScheduleXCalendar calendarApp={calendarApp} />
        </Box>
    )
}
