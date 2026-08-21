import { api } from '@/service/axios'

export interface SheetLinkInfo {
    id: string
    category: string
    label: string
    spreadsheetId: string
    url: string
    columns?: string[] | null
    createdAt: string
    lastSyncedAt?: string | null
}

export interface SheetSyncResult {
    created: number
    updated: number
    failed: number
}

export interface CreateSheetRequest {
    category: string
    categoryLabel?: string
    columns?: string[]
    sheetName?: string
}

interface ResponseValue<T> {
    content: T
    status?: string
    message?: string
}

export const sheetApi = {
    getLinkedSheets: () => api.get<ResponseValue<SheetLinkInfo[]>>('/Sheet'),

    createSheet: (input: CreateSheetRequest) => api.post<ResponseValue<SheetLinkInfo>>('/Sheet', input),

    syncSheet: (id: string) => api.post<ResponseValue<SheetSyncResult>>(`/Sheet/${id}/sync`),

    removeSheetLink: (id: string) => api.delete<ResponseValue<null>>(`/Sheet/${id}`),
}
