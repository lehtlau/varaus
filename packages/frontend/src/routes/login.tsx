import { Trans, useLingui } from '@lingui/react/macro'
import LockOutlined from '@mui/icons-material/LockOutlined'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { useLogin } from '../api/hooks'
import { SettingsButton } from '../components/SettingsButton'
import { useAuthStore } from '../stores/auth'

export const Route = createFileRoute('/login')({
  beforeLoad: () => {
    if (useAuthStore.getState().token) throw redirect({ to: '/dashboard' })
  },
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const login = useLogin()
  const { t } = useLingui()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    login.mutate({ username, password }, { onSuccess: () => navigate({ to: '/dashboard' }) })
  }

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'grid',
        placeItems: 'center',
        p: 2,
        position: 'relative',
      }}
    >
      <Box sx={{ position: 'absolute', top: 8, right: 8 }}>
        <SettingsButton />
      </Box>
      <Card sx={{ width: '100%', maxWidth: 400, borderTop: 4, borderTopColor: 'primary.main' }}>
        <CardContent sx={{ p: 4 }}>
          <Stack component="form" onSubmit={onSubmit} sx={{ gap: 2.5, alignItems: 'center' }}>
            <Avatar sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}>
              <LockOutlined />
            </Avatar>
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="h5">Varaus</Typography>
              <Typography variant="body2" color="text.secondary">
                <Trans>Sign in to continue</Trans>
              </Typography>
            </Box>
            {login.isError && (
              <Alert severity="error" sx={{ width: '100%' }}>
                {login.error instanceof ApiError && login.error.status === 403
                  ? t`Wrong username or password`
                  : t`Sign-in failed`}
              </Alert>
            )}
            <TextField
              label={t`Username`}
              autoComplete="username"
              autoFocus
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <TextField
              label={t`Password`}
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              loading={login.isPending}
            >
              <Trans>Sign in</Trans>
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}
