'use client'

import Dialog from '@mui/material/Dialog'
import DialogTitle from '@mui/material/DialogTitle'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogActions from '@mui/material/DialogActions'
import Button from '@mui/material/Button'

interface DeleteEventDialogProps {
    open: boolean
    eventTitle?: string | null
    loading?: boolean
    onClose: () => void
    onConfirm: () => void
}

export default function DeleteEventDialog({
    open,
    eventTitle,
    loading,
    onClose,
    onConfirm,
}: DeleteEventDialogProps) {
    return (
        <Dialog open={open} onClose={onClose}>
            <DialogTitle>Xoá sự kiện</DialogTitle>
            <DialogContent>
                <DialogContentText>
                    Bạn có chắc muốn xoá sự kiện &quot;{eventTitle}&quot;? Hành động này không thể
                    hoàn tác.
                </DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={loading}>
                    Huỷ
                </Button>
                <Button color="error" variant="contained" onClick={onConfirm} disabled={loading}>
                    {loading ? 'Đang xoá...' : 'Xoá'}
                </Button>
            </DialogActions>
        </Dialog>
    )
}
