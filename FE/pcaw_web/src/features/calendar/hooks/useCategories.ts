'use client'

import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { categoryApi, CustomCategory } from '@/features/calendar/api/category.api'
import {
    CATEGORY_LABELS,
    CATEGORY_CHART_COLORS,
    UNCATEGORIZED_COLOR,
} from '@/features/calendar/constants'

export interface CategoryOption {
    key: string
    label: string
    color: string
    isCustom: boolean
}

const BUILT_IN_OPTIONS: CategoryOption[] = Object.keys(CATEGORY_LABELS).map((key) => ({
    key,
    label: CATEGORY_LABELS[key],
    color: CATEGORY_CHART_COLORS[key],
    isCustom: false,
}))

export const CUSTOM_CATEGORIES_QUERY_KEY = ['custom-categories']

export function useCategories() {
    const query = useQuery({
        queryKey: CUSTOM_CATEGORIES_QUERY_KEY,
        queryFn: async () => (await categoryApi.getCustom()).data.content,
        staleTime: 5 * 60 * 1000,
    })

    const customCategories: CustomCategory[] = useMemo(() => query.data ?? [], [query.data])

    const options = useMemo<CategoryOption[]>(() => {
        const custom: CategoryOption[] = customCategories.map((c) => ({
            key: c.key,
            label: c.label,
            color: c.color,
            isCustom: true,
        }))
        return [...BUILT_IN_OPTIONS, ...custom]
    }, [customCategories])

    return { options, customCategories, isLoading: query.isLoading }
}

export function resolveCategoryLabel(options: CategoryOption[], key?: string | null) {
    if (!key) return null
    return options.find((o) => o.key === key)?.label ?? CATEGORY_LABELS[key] ?? key
}

export function resolveCategoryColor(options: CategoryOption[], key?: string | null) {
    if (!key) return UNCATEGORIZED_COLOR
    return options.find((o) => o.key === key)?.color ?? CATEGORY_CHART_COLORS[key] ?? UNCATEGORIZED_COLOR
}
