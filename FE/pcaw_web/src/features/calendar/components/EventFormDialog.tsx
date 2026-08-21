'use client'

import { useEffect, useState } from 'react'
import { isAxiosError } from 'axios'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import TextField from '@mui/material/TextField'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import Select from '@mui/material/Select'
import MenuItem from '@mui/material/MenuItem'
import Divider from '@mui/material/Divider'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Box from '@mui/material/Box'
import Alert from '@mui/material/Alert'
import Switch from '@mui/material/Switch'
import Autocomplete from '@mui/material/Autocomplete'
import Chip from '@mui/material/Chip'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider'
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns'
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker'
import { vi } from 'date-fns/locale'
import VideocamOutlinedIcon from '@mui/icons-material/VideocamOutlined'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined'
import CheckCircleOutlinedIcon from '@mui/icons-material/CheckCircleOutlined'
import HighlightOffIcon from '@mui/icons-material/HighlightOff'
import HelpOutlineOutlinedIcon from '@mui/icons-material/HelpOutlineOutlined'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import EventOutlinedIcon from '@mui/icons-material/EventOutlined'
import NotesOutlinedIcon from '@mui/icons-material/NotesOutlined'
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined'
import AddIcon from '@mui/icons-material/Add'
import { CalendarEvent, CalendarEventInput } from '@/features/calendar/api/calendar.api'
import { categoryApi, CustomCategory } from '@/features/calendar/api/category.api'
import { CUSTOM_CATEGORIES_QUERY_KEY, useCategories } from '@/features/calendar/hooks/useCategories'
import { UNCATEGORIZED_COLOR } from '@/features/calendar/constants'
import { isPastEvent } from '@/features/calendar/utils'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ADD_CATEGORY_VALUE = '__add_new__'
const DEFAULT_NEW_CATEGORY_COLOR = '#2a78d6'

const RESPONSE_STATUS_META: Record<string, { label: string; color: string; icon: typeof CheckCircleOutlinedIcon }> = {
    accepted: { label: 'Đã đồng ý', color: '#1baf7a', icon: CheckCircleOutlinedIcon },
    declined: { label: 'Đã từ chối', color: '#d03b3b', icon: HighlightOffIcon },
    tentative: { label: 'Chưa chắc chắn', color: '#eda100', icon: HelpOutlineOutlinedIcon },
    needsAction: { label: 'Chưa phản hồi', color: '#898781', icon: AccessTimeIcon },
}

interface EventFormDialogProps {
    open: boolean
    initialEvent?: CalendarEvent | null
    defaultStart?: Date | null
    defaultEnd?: Date | null
    onClose: () => void
    onSubmit: (input: CalendarEventInput) => Promise<void>
    onDelete?: () => void
}

function SectionLabel({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
    return (
        <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', color: 'text.secondary' }}>
            {icon}
            <Typography variant="overline" sx={{ fontWeight: 700, letterSpacing: '0.08em' }}>
                {children}
            </Typography>
        </Stack>
    )
}

export default function EventFormDialog({
    open,
    initialEvent,
    defaultStart,
    defaultEnd,
    onClose,
    onSubmit,
    onDelete,
}: EventFormDialogProps) {
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [start, setStart] = useState<Date | null>(null)
    const [end, setEnd] = useState<Date | null>(null)
    const [category, setCategory] = useState('deadline')
    const [reminderMinutes, setReminderMinutes] = useState('30')
    const [enableMeet, setEnableMeet] = useState(false)
    const [attendees, setAttendees] = useState<string[]>([])
    const [attendeeInput, setAttendeeInput] = useState('')
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const [addingCategory, setAddingCategory] = useState(false)
    const [newCategoryLabel, setNewCategoryLabel] = useState('')
    const [newCategoryColor, setNewCategoryColor] = useState(DEFAULT_NEW_CATEGORY_COLOR)

    const isLocked = !!initialEvent && isPastEvent(initialEvent)

    const queryClient = useQueryClient()
    const { options: categoryOptions, customCategories } = useCategories()
    const saveCategoriesMutation = useMutation({
        mutationFn: (categories: CustomCategory[]) => categoryApi.saveCustom(categories),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: CUSTOM_CATEGORIES_QUERY_KEY }),
    })

    useEffect(() => {
        if (!open) return

        const fallbackStart = defaultStart ?? new Date(Date.now() + 60 * 60 * 1000)
        const fallbackEnd = defaultEnd ?? new Date(Date.now() + 2 * 60 * 60 * 1000)

        // Resets the form to the record being opened; there's no prop this can be derived
        // from during render since `open` toggling is the trigger, not a value change.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setTitle(initialEvent?.title ?? '')
        setDescription(initialEvent?.description ?? '')
        setStart(initialEvent?.start ? new Date(initialEvent.start) : fallbackStart)
        setEnd(initialEvent?.end ? new Date(initialEvent.end) : fallbackEnd)
        setCategory(initialEvent?.category ?? 'deadline')
        setReminderMinutes('30')
        setEnableMeet(!!initialEvent?.meetLink)
        setAttendees(initialEvent?.attendees?.map((a) => a.email) ?? [])
        setAttendeeInput('')
        setAddingCategory(false)
        setNewCategoryLabel('')
        setNewCategoryColor(DEFAULT_NEW_CATEGORY_COLOR)
        setError(null)
    }, [open, initialEvent, defaultStart, defaultEnd])

    const handleAddCategory = async () => {
        const label = newCategoryLabel.trim()
        if (!label) return

        try {
            const response = await saveCategoriesMutation.mutateAsync([
                ...customCategories,
                { key: '', label, color: newCategoryColor },
            ])
            const saved = response.data.content
            const created = saved[saved.length - 1]
            if (created) setCategory(created.key)
            setAddingCategory(false)
            setNewCategoryLabel('')
            setNewCategoryColor(DEFAULT_NEW_CATEGORY_COLOR)
        } catch {
            setError('Không tạo được loại mới, thử lại sau nhé.')
        }
    }

    const handleSubmit = async () => {
        if (!title || !start || !end) {
            setError('Vui lòng nhập đủ tiêu đề, thời gian bắt đầu và kết thúc.')
            return
        }

        setSubmitting(true)
        setError(null)
        try {
            await onSubmit({
                title,
                description: description || undefined,
                start: start.toISOString(),
                end: end.toISOString(),
                category,
                reminderMinutes: reminderMinutes ? Number(reminderMinutes) : undefined,
                enableMeet,
                attendees,
            })
        } catch (err) {
            const message = isAxiosError(err) ? err.response?.data?.message : undefined
            setError(message || (err instanceof Error ? err.message : 'Có lỗi xảy ra.'))
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <LocalizationProvider dateAdapter={AdapterDateFns} adapterLocale={vi}>
            <Dialog
                open={open}
                onClose={onClose}
                fullWidth
                maxWidth="sm"
                slotProps={{ paper: { sx: { borderRadius: 4 } } }}
            >
                <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>
                    {isLocked ? 'Xem sự kiện' : initialEvent ? 'Sửa sự kiện' : 'Tạo sự kiện mới'}
                </DialogTitle>
                <DialogContent>
                    <Stack spacing={3} sx={{ mt: 0.5 }}>
                        {isLocked && (
                            <Alert severity="info" icon={<LockOutlinedIcon fontSize="inherit" />}>
                                Sự kiện đã diễn ra — chỉ xem được, không thể sửa.
                            </Alert>
                        )}

                        <Stack spacing={1.5}>
                            <SectionLabel icon={<NotesOutlinedIcon fontSize="small" />}>Nội dung</SectionLabel>
                            <TextField
                                label="Tiêu đề"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                required
                                fullWidth
                                disabled={isLocked}
                            />
                            <TextField
                                label="Mô tả"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                multiline
                                rows={2}
                                fullWidth
                                disabled={isLocked}
                            />
                        </Stack>

                        <Stack spacing={1.5}>
                            <SectionLabel icon={<EventOutlinedIcon fontSize="small" />}>Thời gian</SectionLabel>
                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                                <DateTimePicker
                                    label="Bắt đầu"
                                    value={start}
                                    onChange={(newValue) => setStart(newValue)}
                                    format="dd/MM/yyyy HH:mm"
                                    ampm={false}
                                    disabled={isLocked}
                                    slotProps={{ textField: { fullWidth: true } }}
                                />
                                <DateTimePicker
                                    label="Kết thúc"
                                    value={end}
                                    onChange={(newValue) => setEnd(newValue)}
                                    format="dd/MM/yyyy HH:mm"
                                    ampm={false}
                                    disabled={isLocked}
                                    slotProps={{ textField: { fullWidth: true } }}
                                />
                            </Stack>
                            <TextField
                                label="Nhắc trước (phút)"
                                type="number"
                                value={reminderMinutes}
                                onChange={(e) => setReminderMinutes(e.target.value)}
                                disabled={isLocked}
                                sx={{ maxWidth: { sm: '48%' } }}
                            />
                        </Stack>

                        <Stack spacing={1.5}>
                            <SectionLabel icon={<CategoryOutlinedIcon fontSize="small" />}>Phân loại</SectionLabel>
                            <FormControl fullWidth disabled={isLocked}>
                                <InputLabel id="event-category-label">Loại</InputLabel>
                                <Select
                                    labelId="event-category-label"
                                    label="Loại"
                                    value={category}
                                    onChange={(e) => {
                                        if (e.target.value === ADD_CATEGORY_VALUE) {
                                            setAddingCategory(true)
                                            return
                                        }
                                        setCategory(e.target.value)
                                    }}
                                    renderValue={(value) => {
                                        const opt = categoryOptions.find((o) => o.key === value)
                                        return (
                                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                                                <Box
                                                    sx={{
                                                        width: 10,
                                                        height: 10,
                                                        borderRadius: '50%',
                                                        flexShrink: 0,
                                                        bgcolor: opt?.color ?? UNCATEGORIZED_COLOR,
                                                    }}
                                                />
                                                <span>{opt?.label ?? value}</span>
                                            </Stack>
                                        )
                                    }}
                                >
                                    {categoryOptions.map((opt) => (
                                        <MenuItem key={opt.key} value={opt.key}>
                                            <Box
                                                sx={{
                                                    width: 10,
                                                    height: 10,
                                                    borderRadius: '50%',
                                                    bgcolor: opt.color,
                                                    mr: 1.25,
                                                    flexShrink: 0,
                                                }}
                                            />
                                            {opt.label}
                                        </MenuItem>
                                    ))}
                                    <Divider />
                                    <MenuItem value={ADD_CATEGORY_VALUE} sx={{ color: 'primary.main', fontWeight: 600 }}>
                                        <AddIcon fontSize="small" sx={{ mr: 1 }} />
                                        Thêm loại mới
                                    </MenuItem>
                                </Select>
                            </FormControl>

                            {addingCategory && (
                                <Stack
                                    direction="row"
                                    spacing={1.5}
                                    sx={{
                                        alignItems: 'center',
                                        p: 1.5,
                                        borderRadius: 2,
                                        bgcolor: 'grey.50',
                                        border: 1,
                                        borderColor: 'divider',
                                    }}
                                >
                                    <TextField
                                        size="small"
                                        label="Tên loại mới"
                                        value={newCategoryLabel}
                                        onChange={(e) => setNewCategoryLabel(e.target.value)}
                                        fullWidth
                                        autoFocus
                                    />
                                    <Box
                                        component="input"
                                        type="color"
                                        value={newCategoryColor}
                                        onChange={(e) => setNewCategoryColor(e.currentTarget.value)}
                                        sx={{
                                            width: 40,
                                            height: 40,
                                            flexShrink: 0,
                                            border: 'none',
                                            borderRadius: 1.5,
                                            cursor: 'pointer',
                                            p: 0,
                                            bgcolor: 'transparent',
                                        }}
                                    />
                                    <Button
                                        size="small"
                                        variant="contained"
                                        onClick={handleAddCategory}
                                        disabled={!newCategoryLabel.trim() || saveCategoriesMutation.isPending}
                                    >
                                        Thêm
                                    </Button>
                                    <Button size="small" onClick={() => setAddingCategory(false)}>
                                        Huỷ
                                    </Button>
                                </Stack>
                            )}
                        </Stack>

                        {!isLocked && (
                            <Stack
                                direction="row"
                                spacing={1.5}
                                sx={{
                                    alignItems: 'center',
                                    p: 1.5,
                                    borderRadius: 2,
                                    border: 1,
                                    borderColor: 'divider',
                                }}
                            >
                                <VideocamOutlinedIcon color={enableMeet ? 'primary' : 'action'} />
                                <Box sx={{ flexGrow: 1 }}>
                                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                        Tạo Google Meet
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary">
                                        Tự sinh link họp trực tuyến kèm sự kiện
                                    </Typography>
                                </Box>
                                <Switch
                                    checked={enableMeet}
                                    onChange={(e) => setEnableMeet(e.target.checked)}
                                />
                            </Stack>
                        )}

                        {!isLocked && (
                            <Stack spacing={1.5}>
                                <SectionLabel icon={<GroupOutlinedIcon fontSize="small" />}>
                                    Người tham gia
                                </SectionLabel>
                                <Autocomplete
                                    multiple
                                    freeSolo
                                    options={[]}
                                    value={attendees}
                                    inputValue={attendeeInput}
                                    onInputChange={(_, newInputValue, reason) => {
                                        if (reason === 'input') setAttendeeInput(newInputValue)
                                    }}
                                    onChange={(_, newValue) => {
                                        const cleaned = Array.from(
                                            new Set(
                                                newValue
                                                    .map((v) => v.trim().toLowerCase())
                                                    .filter((v) => EMAIL_PATTERN.test(v))
                                            )
                                        )
                                        setAttendees(cleaned)
                                        setAttendeeInput('')
                                    }}
                                    renderValue={(value, getItemProps) =>
                                        value.map((email, index) => {
                                            const { key, ...itemProps } = getItemProps({ index })
                                            return (
                                                <Chip key={key} label={String(email)} size="small" {...itemProps} />
                                            )
                                        })
                                    }
                                    renderInput={(params) => (
                                        <TextField
                                            {...params}
                                            label="Email"
                                            placeholder="Nhập email rồi nhấn Enter"
                                            helperText="Google sẽ tự gửi email mời khi bạn lưu sự kiện."
                                        />
                                    )}
                                />
                            </Stack>
                        )}
                        {(initialEvent?.attendees?.length ?? 0) > 0 && (
                            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                                {initialEvent?.attendees?.map((a) => {
                                    const meta =
                                        RESPONSE_STATUS_META[a.responseStatus ?? 'needsAction'] ??
                                        RESPONSE_STATUS_META.needsAction
                                    const StatusIcon = meta.icon
                                    return (
                                        <Tooltip key={a.email} title={meta.label}>
                                            <Chip
                                                icon={<StatusIcon sx={{ color: `${meta.color} !important` }} />}
                                                label={a.displayName || a.email}
                                                size="small"
                                            />
                                        </Tooltip>
                                    )
                                })}
                            </Stack>
                        )}
                        {initialEvent?.meetLink && (
                            <Alert
                                severity="info"
                                icon={<VideocamOutlinedIcon fontSize="inherit" />}
                                action={
                                    <Button
                                        component="a"
                                        href={initialEvent.meetLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        size="small"
                                        color="inherit"
                                    >
                                        Mở Meet
                                    </Button>
                                }
                            >
                                Sự kiện này đã có Google Meet.
                            </Alert>
                        )}
                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                </DialogContent>
                <DialogActions
                    sx={{
                        justifyContent: initialEvent && onDelete && !isLocked ? 'space-between' : 'flex-end',
                        px: 3,
                        pb: 2.5,
                    }}
                >
                    {initialEvent && onDelete && !isLocked && (
                        <Button color="error" onClick={onDelete} disabled={submitting}>
                            Xoá sự kiện
                        </Button>
                    )}
                    <Stack direction="row" spacing={1}>
                        <Button onClick={onClose} disabled={submitting}>
                            {isLocked ? 'Đóng' : 'Huỷ'}
                        </Button>
                        {!isLocked && (
                            <Button variant="contained" onClick={handleSubmit} disabled={submitting}>
                                {submitting ? 'Đang lưu...' : 'Lưu'}
                            </Button>
                        )}
                    </Stack>
                </DialogActions>
            </Dialog>
        </LocalizationProvider>
    )
}
