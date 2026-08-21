import { api } from '@/service/axios'

export interface CustomCategory {
    key: string
    label: string
    color: string
}

interface ResponseValue<T> {
    content: T
    status?: string
    message?: string
}

export const categoryApi = {
    getCustom: () => api.get<ResponseValue<CustomCategory[]>>('/Category'),
    saveCustom: (categories: CustomCategory[]) =>
        api.put<ResponseValue<CustomCategory[]>>('/Category', categories),
}
