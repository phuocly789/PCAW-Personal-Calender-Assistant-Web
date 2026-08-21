'use client'

import Box from '@mui/material/Box'
import Tooltip from '@mui/material/Tooltip'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { CATEGORY_LABELS, CATEGORY_CHART_COLORS, UNCATEGORIZED_COLOR } from '@/features/calendar/constants'
import type { CategoryStat } from '@/features/calendar/api/calendar.api'

interface TimeBreakdownBarProps {
    categories: CategoryStat[]
}

export default function TimeBreakdownBar({ categories }: TimeBreakdownBarProps) {
    if (categories.length === 0) {
        return (
            <Typography variant="body2" color="text.secondary">
                Không có sự kiện nào có giờ cụ thể trong khoảng thời gian đã chọn.
            </Typography>
        )
    }

    return (
        <Stack spacing={2}>
            <Box
                sx={{
                    display: 'flex',
                    height: 24,
                    borderRadius: '4px',
                    overflow: 'hidden',
                    gap: '2px',
                    bgcolor: 'background.paper',
                }}
            >
                {categories.map((c) => (
                    <Tooltip
                        key={c.category}
                        arrow
                        title={`${CATEGORY_LABELS[c.category] ?? c.category}: ${c.totalHours}h · ${c.percentage}% · ${c.eventCount} sự kiện`}
                    >
                        <Box
                            sx={{
                                width: `${c.percentage}%`,
                                minWidth: c.percentage > 0 ? 4 : 0,
                                bgcolor: CATEGORY_CHART_COLORS[c.category] ?? UNCATEGORIZED_COLOR,
                                transition: 'opacity 0.15s',
                                cursor: 'default',
                                '&:hover': { opacity: 0.85 },
                            }}
                        />
                    </Tooltip>
                ))}
            </Box>

            <Stack direction="row" spacing={2.5} sx={{ flexWrap: 'wrap' }}>
                {categories.map((c) => (
                    <Stack key={c.category} direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
                        <Box
                            sx={{
                                width: 10,
                                height: 10,
                                borderRadius: '2px',
                                bgcolor: CATEGORY_CHART_COLORS[c.category] ?? UNCATEGORIZED_COLOR,
                                flexShrink: 0,
                            }}
                        />
                        <Typography variant="body2">
                            {CATEGORY_LABELS[c.category] ?? c.category} — {c.percentage}%
                        </Typography>
                    </Stack>
                ))}
            </Stack>
        </Stack>
    )
}
