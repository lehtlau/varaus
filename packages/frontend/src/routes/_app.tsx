import { useLingui } from '@lingui/react/macro'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import AppBar from '@mui/material/AppBar'
import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import Toolbar from '@mui/material/Toolbar'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useQueryClient } from '@tanstack/react-query'
import { createFileRoute, Link, Navigate, Outlet, redirect } from '@tanstack/react-router'
import { FeaturePill } from '../components/FeaturePill'
import { SettingsButton } from '../components/SettingsButton'
import { UserMenu } from '../components/UserMenu'
import { useAuthStore } from '../stores/auth'

/** Layout for every signed-in page: app bar with the feature pill, then the page. */
export const Route = createFileRoute('/_app')({
  beforeLoad: () => {
    if (!useAuthStore.getState().token) throw redirect({ to: '/login' })
  },
  component: AppLayout,
})

function AppLayout() {
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const queryClient = useQueryClient()
  const { t } = useLingui()

  // The session can end while on a page (sign-out, or the API rejecting an expired token)
  if (!user) return <Navigate to="/login" />

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default' }}>
      <AppBar position="sticky">
        <Toolbar sx={{ gap: 2, flexWrap: 'wrap', py: { xs: 1, md: 0 } }}>
          <Typography
            component={Link}
            to="/dashboard"
            variant="h6"
            sx={{ color: 'primary.main', textDecoration: 'none', fontWeight: 800 }}
          >
            Varaus
          </Typography>
          <Box
            sx={{
              order: { xs: 3, md: 0 },
              flexBasis: { xs: '100%', md: 'auto' },
              display: 'flex',
              minWidth: 0,
            }}
          >
            <FeaturePill role={user.role} />
          </Box>
          <Stack direction="row" sx={{ ml: 'auto', alignItems: 'center', gap: 0.5 }}>
            <UserMenu user={user} />
            <SettingsButton />
            <Tooltip title={t`Sign out`}>
              <IconButton
                color="inherit"
                aria-label={t`Sign out`}
                onClick={() => {
                  logout()
                  queryClient.clear()
                }}
              >
                <LogoutOutlined />
              </IconButton>
            </Tooltip>
          </Stack>
        </Toolbar>
      </AppBar>
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Outlet />
      </Container>
    </Box>
  )
}
