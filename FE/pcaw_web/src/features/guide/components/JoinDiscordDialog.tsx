'use client'

import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogActions from '@mui/material/DialogActions'
import Box from '@mui/material/Box'
import Avatar from '@mui/material/Avatar'
import Typography from '@mui/material/Typography'
import Button from '@mui/material/Button'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import DiscordIcon from '@/components/icons/DiscordIcon'

const DISCORD_INVITE_URL = 'https://discord.gg/yeEMCUMPA'

interface JoinDiscordDialogProps {
    open: boolean
    onClose: () => void
}

export default function JoinDiscordDialog({ open, onClose }: JoinDiscordDialogProps) {
    return (
        <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
            <DialogContent sx={{ textAlign: 'center', pt: 4, pb: 2 }}>
                <Avatar sx={{ width: 64, height: 64, bgcolor: '#5865F2', mx: 'auto', mb: 2 }}>
                    <DiscordIcon sx={{ fontSize: 34, color: '#fff' }} />
                </Avatar>

                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 0.75, mb: 1 }}>
                    <CheckCircleIcon color="success" fontSize="small" />
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                        Đã liên kết Discord thành công
                    </Typography>
                </Box>

                <Typography variant="body2" color="text.secondary">
                    Còn 1 bước nữa — tham gia server Discord chính thức của PCAW để bot có thể nhắn tin
                    và hỗ trợ bạn quản lý lịch. Nếu bỏ qua bước này, bot sẽ chưa trả lời được tin nhắn
                    của bạn đâu nhé.
                </Typography>
            </DialogContent>
            <DialogActions sx={{ flexDirection: 'column', gap: 1, px: 3, pb: 3 }}>
                <Button
                    component="a"
                    href={DISCORD_INVITE_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    variant="contained"
                    fullWidth
                    size="large"
                    onClick={onClose}
                    endIcon={<OpenInNewIcon />}
                    sx={{ bgcolor: '#5865F2', '&:hover': { bgcolor: '#4752c4' } }}
                >
                    Tham gia server Discord
                </Button>
                <Button fullWidth onClick={onClose} color="inherit">
                    Để sau
                </Button>
            </DialogActions>
        </Dialog>
    )
}
