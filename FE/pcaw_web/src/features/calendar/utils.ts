import { CalendarEvent } from '@/features/calendar/api/calendar.api'

export function isPastEvent(event: CalendarEvent) {
    const reference = event.end ?? event.start
    if (!reference) return false
    return new Date(reference).getTime() < Date.now()
}
