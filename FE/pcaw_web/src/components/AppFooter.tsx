import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import Link from '@mui/material/Link'

const FEEDBACK_FORM_URL = 'https://forms.gle/fNXjCYh376E4CYDM9'

export default function AppFooter() {
    const year = new Date().getFullYear()

    return (
        <Box
            component="footer"
            sx={{
                borderTop: 1,
                borderColor: 'divider',
                minHeight: 64,
                display: 'flex',
                flexDirection: { xs: 'column', sm: 'row' },
                alignItems: 'center',
                justifyContent: 'center',
                gap: { xs: 0.5, sm: 1.5 },
                py: { xs: 1.5, sm: 0 },
                mt: 4,
                textAlign: 'center',
            }}
        >
            <Typography variant="caption" color="text.secondary">
                © {year} PCAW — Developed by LMP
            </Typography>
            <Box
                sx={{
                    display: { xs: 'none', sm: 'block' },
                    width: '1px',
                    height: 14,
                    bgcolor: 'divider',
                }}
            />
            <Link
                href={FEEDBACK_FORM_URL}
                target="_blank"
                rel="noopener noreferrer"
                variant="caption"
                underline="hover"
            >
                Gửi phản hồi
            </Link>
        </Box>
    )
}
