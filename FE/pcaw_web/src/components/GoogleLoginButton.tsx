'use client'

import Button from '@mui/material/Button'
import GoogleIcon from '@/components/icons/GoogleIcon'

interface GoogleLoginButtonProps {
    onClick: () => void
}

// Theo sát style nút "Sign in with Google" chính thức của Google:
// nền trắng, viền xám nhạt, chữ không viết hoa, đổ bóng nhẹ tăng dần khi hover.
export default function GoogleLoginButton({ onClick }: GoogleLoginButtonProps) {
    return (
        <Button
            onClick={onClick}
            startIcon={<GoogleIcon sx={{ fontSize: 20 }} />}
            disableElevation
            sx={{
                bgcolor: '#fff',
                color: '#3c4043',
                border: '1px solid #dadce0',
                borderRadius: '8px',
                textTransform: 'none',
                fontWeight: 500,
                fontSize: 15,
                height: 44,
                px: 3,
                boxShadow: '0 1px 2px 0 rgba(60,64,67,.30), 0 1px 3px 1px rgba(60,64,67,.15)',
                transition: 'box-shadow 0.15s, background-color 0.15s',
                '&:hover': {
                    bgcolor: '#f8f9fa',
                    boxShadow: '0 1px 3px 0 rgba(60,64,67,.30), 0 4px 8px 3px rgba(60,64,67,.15)',
                },
            }}
        >
            Đăng nhập bằng Google
        </Button>
    )
}
