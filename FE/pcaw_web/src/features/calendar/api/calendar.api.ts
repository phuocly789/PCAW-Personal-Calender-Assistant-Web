import { api } from '@/service/axios'

export interface CalendarEventAttendee {
    email: string
    displayName?: string | null
    responseStatus?: string | null // 'accepted' | 'declined' | 'tentative' | 'needsAction'
}

export interface CalendarEvent {
    id: string
    title?: string | null
    description?: string | null
    start?: string | null
    end?: string | null
    category?: string | null
    source?: string | null
    htmlLink?: string | null
    meetLink?: string | null
    attendees?: CalendarEventAttendee[]
}

export interface CalendarEventInput {
    title: string
    description?: string
    start: string
    end: string
    category?: string
    reminderMinutes?: number
    enableMeet?: boolean
    attendees?: string[]
}

export interface CategoryStat {
    category: string
    eventCount: number
    totalHours: number
    percentage: number
}

export interface SourceStat {
    source: string
    eventCount: number
    totalHours: number
}

export interface DailyStat {
    date: string
    totalHours: number
    eventCount: number
}

export interface CalendarStats {
    from: string
    to: string
    totalHours: number
    totalEvents: number
    categories: CategoryStat[]
    sources: SourceStat[]
    daily: DailyStat[]
}

interface ResponseValue<T> {
    content: T
    status?: string
    message?: string
}

export const calendarApi = {
    listEvents: (from?: string, to?: string) =>
        api.get<ResponseValue<CalendarEvent[]>>('/Calendar/events', { params: { from, to } }),

    createEvent: (input: CalendarEventInput) =>
        api.post<ResponseValue<CalendarEvent>>('/Calendar/events', input),

    updateEvent: (eventId: string, input: CalendarEventInput) =>
        api.put<ResponseValue<CalendarEvent>>(`/Calendar/events/${eventId}`, input),

    deleteEvent: (eventId: string) => api.delete<ResponseValue<null>>(`/Calendar/events/${eventId}`),

    getStats: (from?: string, to?: string) =>
        api.get<ResponseValue<CalendarStats>>('/Calendar/stats', { params: { from, to } }),
}
