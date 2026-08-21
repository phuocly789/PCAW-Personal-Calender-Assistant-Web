import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Typography from '@mui/material/Typography'
import Box from '@mui/material/Box'

interface StatTileProps {
    label: string
    value: string
    valueColor?: string
    icon?: React.ReactNode
}

export default function StatTile({ label, value, valueColor, icon }: StatTileProps) {
    return (
        <Card variant="outlined" sx={{ height: '100%' }}>
            <CardContent>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography variant="body2" color="text.secondary">
                        {label}
                    </Typography>
                    {icon}
                </Box>
                <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5, color: valueColor }}>
                    {value}
                </Typography>
            </CardContent>
        </Card>
    )
}
