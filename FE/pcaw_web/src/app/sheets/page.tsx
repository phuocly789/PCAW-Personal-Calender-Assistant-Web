'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { sheetApi, SheetLinkInfo } from '@/features/sheet/api/sheet.api'
import { BUILT_IN_TEMPLATE_CATEGORIES, SHEET_FIELD_OPTIONS } from '@/features/sheet/constants'
import { useCategories, resolveCategoryColor } from '@/features/calendar/hooks/useCategories'
import AppBar from '@mui/material/AppBar'
import Toolbar from '@mui/material/Toolbar'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import Container from '@mui/material/Container'
import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Divider from '@mui/material/Divider'
import Chip from '@mui/material/Chip'
import IconButton from '@mui/material/IconButton'
import CircularProgress from '@mui/material/CircularProgress'
import Alert from '@mui/material/Alert'
import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import Select from '@mui/material/Select'
import MenuItem from '@mui/material/MenuItem'
import FormControlLabel from '@mui/material/FormControlLabel'
import Checkbox from '@mui/material/Checkbox'
import TextField from '@mui/material/TextField'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import AddIcon from '@mui/icons-material/Add'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import SyncIcon from '@mui/icons-material/Sync'
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined'
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined'
import AppLogo from '@/components/icons/AppLogo'
import AppFooter from '@/components/AppFooter'

function formatDateTime(iso?: string | null) {
    if (!iso) return 'Chưa đồng bộ lần nào'
    return new Date(iso).toLocaleString('vi-VN')
}

export default function SheetsPage() {
    const queryClient = useQueryClient()
    const { options: categoryOptions } = useCategories()

    const [createOpen, setCreateOpen] = useState(false)
    const [category, setCategory] = useState('deadline')
    const [sheetName, setSheetName] = useState('')
    const [selectedFields, setSelectedFields] = useState<string[]>(['title', 'date'])
    const [deletingId, setDeletingId] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    const { data, isLoading, isError } = useQuery({
        queryKey: ['sheet-links'],
        queryFn: async () => (await sheetApi.getLinkedSheets()).data.content,
    })

    const createMutation = useMutation({
        mutationFn: () => {
            const opt = categoryOptions.find((o) => o.key === category)
            const isBuiltIn = BUILT_IN_TEMPLATE_CATEGORIES.includes(category)
            return sheetApi.createSheet({
                category,
                categoryLabel: opt?.label,
                columns: isBuiltIn ? undefined : selectedFields,
                sheetName: sheetName.trim(),
            })
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sheet-links'] })
            setCreateOpen(false)
            setSelectedFields(['title', 'date'])
            setSheetName('')
        },
        onError: () => setError('Không tạo được sheet, thử lại sau nhé.'),
    })

    const syncMutation = useMutation({
        mutationFn: (id: string) => sheetApi.syncSheet(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sheet-links'] }),
    })

    const removeMutation = useMutation({
        mutationFn: (id: string) => sheetApi.removeSheetLink(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['sheet-links'] })
            setDeletingId(null)
        },
    })

    const sheets = data ?? []
    const isBuiltIn = BUILT_IN_TEMPLATE_CATEGORIES.includes(category)

    const toggleField = (key: string) => {
        setSelectedFields((prev) => (prev.includes(key) ? prev.filter((f) => f !== key) : [...prev, key]))
    }

    return (
        <Box sx={{ minHeight: '100vh', bgcolor: 'grey.50', display: 'flex', flexDirection: 'column' }}>
            <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: 'divider' }}>
                <Toolbar>
                    <IconButton component={Link} href="/" title="Về trang chủ" sx={{ mr: 1 }}>
                        <ArrowBackIcon />
                    </IconButton>
                    <Box sx={{ display: { xs: 'none', sm: 'flex' }, mr: 1 }}>
                        <AppLogo height={22} />
                    </Box>
                    <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 700 }}>
                        Google Sheet
                    </Typography>
                    <Button
                        variant="contained"
                        startIcon={<AddIcon />}
                        onClick={() => {
                            setError(null)
                            setSheetName(categoryOptions.find((o) => o.key === category)?.label ?? '')
                            setCreateOpen(true)
                        }}
                    >
                        Tạo sheet mới
                    </Button>
                </Toolbar>
            </AppBar>

            <Container maxWidth="md" sx={{ py: 4, flex: 1 }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                    Tạo sheet trên Google Drive của chính bạn theo mẫu ứng với từng loại — điền dữ liệu vào
                    sheet rồi bấm &quot;Đồng bộ&quot; để tự động tạo/cập nhật sự kiện tương ứng trên Calendar.
                </Typography>

                {isLoading && (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                        <CircularProgress />
                    </Box>
                )}

                {isError && <Alert severity="error">Không tải được danh sách sheet.</Alert>}

                {!isLoading && !isError && sheets.length === 0 && (
                    <Paper variant="outlined" sx={{ borderRadius: 3, py: 6 }}>
                        <Stack spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
                            <TableChartOutlinedIcon fontSize="large" />
                            <Typography variant="body2">Bạn chưa liên kết sheet nào.</Typography>
                        </Stack>
                    </Paper>
                )}

                {sheets.length > 0 && (
                    <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
                        <Stack divider={<Divider />}>
                            {sheets.map((sheet: SheetLinkInfo) => {
                                const color = resolveCategoryColor(categoryOptions, sheet.category)
                                return (
                                    <Stack
                                        key={sheet.id}
                                        direction="row"
                                        spacing={1.5}
                                        sx={{ alignItems: 'center', px: 2, py: 1.75 }}
                                    >
                                        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                                            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.25 }}>
                                                <Chip
                                                    label={sheet.label}
                                                    size="small"
                                                    sx={{ bgcolor: `${color}26`, color, fontWeight: 600 }}
                                                />
                                            </Stack>
                                            <Typography variant="caption" color="text.secondary">
                                                {formatDateTime(sheet.lastSyncedAt)}
                                            </Typography>
                                        </Box>
                                        <IconButton
                                            component="a"
                                            href={sheet.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            title="Mở sheet"
                                            size="small"
                                        >
                                            <OpenInNewIcon fontSize="small" />
                                        </IconButton>
                                        <Button
                                            size="small"
                                            startIcon={
                                                syncMutation.isPending && syncMutation.variables === sheet.id ? (
                                                    <CircularProgress size={14} color="inherit" />
                                                ) : (
                                                    <SyncIcon fontSize="small" />
                                                )
                                            }
                                            onClick={() => syncMutation.mutate(sheet.id)}
                                            disabled={syncMutation.isPending}
                                        >
                                            Đồng bộ
                                        </Button>
                                        <IconButton
                                            size="small"
                                            title="Bỏ liên kết"
                                            onClick={() => setDeletingId(sheet.id)}
                                        >
                                            <DeleteOutlineIcon fontSize="small" color="error" />
                                        </IconButton>
                                    </Stack>
                                )
                            })}
                        </Stack>
                    </Paper>
                )}
            </Container>

            <AppFooter />

            <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="xs">
                <DialogTitle sx={{ fontWeight: 700 }}>Tạo sheet mới</DialogTitle>
                <DialogContent>
                    <Stack spacing={2.5} sx={{ mt: 1 }}>
                        <FormControl fullWidth>
                            <InputLabel id="sheet-category-label">Loại</InputLabel>
                            <Select
                                labelId="sheet-category-label"
                                label="Loại"
                                value={category}
                                onChange={(e) => {
                                    const nextCategory = e.target.value
                                    const currentLabel = categoryOptions.find((o) => o.key === category)?.label
                                    if (!sheetName.trim() || sheetName === currentLabel) {
                                        setSheetName(categoryOptions.find((o) => o.key === nextCategory)?.label ?? '')
                                    }
                                    setCategory(nextCategory)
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
                                                display: 'inline-block',
                                                mr: 1.25,
                                            }}
                                        />
                                        {opt.label}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <TextField
                            label="Tên sheet"
                            required
                            fullWidth
                            value={sheetName}
                            onChange={(e) => setSheetName(e.target.value)}
                            error={createOpen && !sheetName.trim()}
                            helperText={
                                createOpen && !sheetName.trim()
                                    ? 'Đặt tên cho sheet trước khi tạo.'
                                    : 'Tên file sẽ hiển thị trên Google Drive của bạn.'
                            }
                        />

                        {isBuiltIn ? (
                            <Alert severity="info">
                                Loại này dùng mẫu cột có sẵn (phù hợp riêng cho{' '}
                                {categoryOptions.find((o) => o.key === category)?.label}).
                            </Alert>
                        ) : (
                            <Box>
                                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                                    Chọn cột muốn có trong sheet
                                </Typography>
                                <Stack spacing={0.25}>
                                    {SHEET_FIELD_OPTIONS.map((field) => (
                                        <FormControlLabel
                                            key={field.key}
                                            control={
                                                <Checkbox
                                                    size="small"
                                                    checked={selectedFields.includes(field.key) || !!field.required}
                                                    disabled={field.required}
                                                    onChange={() => toggleField(field.key)}
                                                />
                                            }
                                            label={field.label}
                                        />
                                    ))}
                                </Stack>
                            </Box>
                        )}

                        {error && <Alert severity="error">{error}</Alert>}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setCreateOpen(false)} disabled={createMutation.isPending}>
                        Huỷ
                    </Button>
                    <Button
                        variant="contained"
                        onClick={() => createMutation.mutate()}
                        disabled={createMutation.isPending || !sheetName.trim()}
                    >
                        {createMutation.isPending ? 'Đang tạo...' : 'Tạo sheet'}
                    </Button>
                </DialogActions>
            </Dialog>

            <Dialog open={!!deletingId} onClose={() => setDeletingId(null)} maxWidth="xs" fullWidth>
                <DialogTitle sx={{ fontWeight: 700 }}>Bỏ liên kết sheet?</DialogTitle>
                <DialogContent>
                    <Typography variant="body2" color="text.secondary">
                        File sheet trên Google Drive của bạn sẽ không bị xoá, chỉ ngừng đồng bộ với Calendar.
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeletingId(null)} disabled={removeMutation.isPending}>
                        Huỷ
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        onClick={() => deletingId && removeMutation.mutate(deletingId)}
                        disabled={removeMutation.isPending}
                    >
                        Bỏ liên kết
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    )
}
