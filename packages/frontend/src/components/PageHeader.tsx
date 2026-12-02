import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <Box sx={{ mb: 3, textAlign: 'center' }}>
      <Typography variant="h4">{title}</Typography>
      {subtitle && <Typography color="text.secondary">{subtitle}</Typography>}
    </Box>
  )
}
