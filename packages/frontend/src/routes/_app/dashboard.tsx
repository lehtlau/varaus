import { Trans, useLingui } from '@lingui/react/macro'
import ArrowForward from '@mui/icons-material/ArrowForward'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardActionArea from '@mui/material/CardActionArea'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { createFileRoute, Link } from '@tanstack/react-router'
import { FEATURES, ROLE_LABEL } from '../../lib/roles'
import { useAuthStore } from '../../stores/auth'

export const Route = createFileRoute('/_app/dashboard')({
  component: Dashboard,
})

function Dashboard() {
  const user = useAuthStore((s) => s.user)!
  const { i18n } = useLingui()
  const name = user.name
  const role = i18n._(ROLE_LABEL[user.role]).toLowerCase()
  return (
    <Stack sx={{ gap: 3 }}>
      <Box sx={{ textAlign: 'center' }}>
        <Typography variant="h4">
          <Trans>Welcome, {name}</Trans>
        </Typography>
        <Typography color="text.secondary">
          <Trans>Signed in as {role}. Here is what you can do:</Trans>
        </Typography>
      </Box>
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 340px))',
          justifyContent: 'center',
        }}
      >
        {FEATURES[user.role].map((f) => {
          const Icon = f.icon
          return (
            <Card key={f.key}>
              <CardActionArea component={Link} to={f.to} sx={{ height: '100%' }}>
                <CardContent>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, mb: 1 }}>
                    <Icon color="primary" />
                    <Typography variant="h6" sx={{ flex: 1 }}>
                      {i18n._(f.label)}
                    </Typography>
                    <ArrowForward fontSize="small" color="action" />
                  </Stack>
                  <Typography variant="body2" color="text.secondary">
                    {i18n._(f.description)}
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          )
        })}
      </Box>
    </Stack>
  )
}
