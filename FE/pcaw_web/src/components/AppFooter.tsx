import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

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
                alignItems: 'center',
                justifyContent: 'center',
                mt: 4,
                textAlign: 'center',
            }}
        >
            <Typography variant="caption" color="text.secondary">
                © {year} PCAW — Developed by LMP
            </Typography>
        </Box>
    )
}
