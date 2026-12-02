import { Trans, useLingui } from '@lingui/react/macro'
import AlternateEmailOutlined from '@mui/icons-material/AlternateEmailOutlined'
import KeyOutlined from '@mui/icons-material/KeyOutlined'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Chip from '@mui/material/Chip'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import Stack from '@mui/material/Stack'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useState, type ReactNode } from 'react'
import { FEATURES, ROLE_ICON, ROLE_LABEL } from '../lib/roles'
import type { AuthUser } from '../stores/auth'

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Box sx={{ minWidth: 0, textAlign: 'right', overflowWrap: 'anywhere' }}>{children}</Box>
    </Stack>
  )
}

/** Username button in the app bar that opens a dialog with the signed-in user's details. */
export function UserMenu({ user }: { user: AuthUser }) {
  const [open, setOpen] = useState(false)
  const { t, i18n } = useLingui()
  const notImplemented = t`This function has not been implemented yet`
  const RoleIcon = ROLE_ICON[user.role]
  const features = FEATURES[user.role]
  const initial = user.name.charAt(0).toUpperCase()

  return (
    <>
      <Tooltip title={t`Account`}>
        <Button
          color="inherit"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-label={t`Account: ${user.name}`}
          startIcon={<Avatar sx={{ width: 24, height: 24, fontSize: 14 }}>{initial}</Avatar>}
          sx={{ textTransform: 'none', color: 'text.secondary', minWidth: 0 }}
        >
          <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
            {user.name}
          </Box>
        </Button>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>
          <Trans>Account</Trans>
        </DialogTitle>
        <DialogContent>
          <Stack sx={{ gap: 2 }}>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
              <Avatar>{initial}</Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
                  {user.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {user.email}
                </Typography>
              </Box>
            </Stack>
            <Divider />
            <Stack sx={{ gap: 1 }}>
              <InfoRow label={t`Username`}>
                <Typography variant="body2">{user.username}</Typography>
              </InfoRow>
              <InfoRow label={t`Role`}>
                <Chip size="small" icon={<RoleIcon />} label={i18n._(ROLE_LABEL[user.role])} />
              </InfoRow>
              <InfoRow label={t`Email`}>
                <Typography variant="body2">{user.email}</Typography>
              </InfoRow>
              <InfoRow label={t`User ID`}>
                <Typography variant="body2">#{user.userId}</Typography>
              </InfoRow>
              <InfoRow label={t`Access`}>
                <Typography variant="body2">
                  {features.map((f) => i18n._(f.label)).join(', ')}
                </Typography>
              </InfoRow>
            </Stack>
            <Divider />
            <Stack direction="row" sx={{ gap: 1 }}>
              {/* Disabled buttons don't fire mouse events, so the span carries the tooltip */}
              <Tooltip title={notImplemented}>
                <Box component="span" sx={{ flex: 1 }}>
                  <Button
                    fullWidth
                    variant="outlined"
                    size="small"
                    disabled
                    startIcon={<AlternateEmailOutlined />}
                  >
                    <Trans>Change email</Trans>
                  </Button>
                </Box>
              </Tooltip>
              <Tooltip title={notImplemented}>
                <Box component="span" sx={{ flex: 1 }}>
                  <Button
                    fullWidth
                    variant="outlined"
                    size="small"
                    disabled
                    startIcon={<KeyOutlined />}
                  >
                    <Trans>Change password</Trans>
                  </Button>
                </Box>
              </Tooltip>
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>
            <Trans>Done</Trans>
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
