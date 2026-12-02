import { Trans, useLingui } from '@lingui/react/macro'
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlined from '@mui/icons-material/LightModeOutlined'
import SettingsBrightnessOutlined from '@mui/icons-material/SettingsBrightnessOutlined'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useColorScheme } from '@mui/material/styles'
import { useState } from 'react'
import { activateLocale, LOCALES, type Locale } from '../i18n'

type Mode = 'light' | 'dark' | 'system'

/** Gear icon that opens the settings dialog. Theme and language are remembered in localStorage. */
export function SettingsButton() {
  const [open, setOpen] = useState(false)
  const { mode, setMode } = useColorScheme()
  const { t, i18n } = useLingui()

  const modes: { value: Mode; label: string; icon: typeof LightModeOutlined }[] = [
    { value: 'light', label: t`Light`, icon: LightModeOutlined },
    { value: 'dark', label: t`Dark`, icon: DarkModeOutlined },
    { value: 'system', label: t`System`, icon: SettingsBrightnessOutlined },
  ]

  return (
    <>
      <Tooltip title={t`Settings`}>
        <IconButton color="inherit" aria-label={t`Settings`} onClick={() => setOpen(true)}>
          <SettingsOutlined />
        </IconButton>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>
          <Trans>Settings</Trans>
        </DialogTitle>
        <DialogContent>
          <Stack sx={{ gap: 1 }}>
            <Typography variant="subtitle2" id="theme-label">
              <Trans>Theme</Trans>
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              aria-labelledby="theme-label"
              value={mode ?? 'light'}
              // Clicking the selected option gives null; keep the current mode then
              onChange={(_e, value: Mode | null) => value && setMode(value)}
            >
              {modes.map(({ value, label, icon: Icon }) => (
                <ToggleButton key={value} value={value} sx={{ gap: 1 }}>
                  <Icon fontSize="small" />
                  {label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <Typography variant="caption" color="text.secondary">
              <Trans>System follows your device's light or dark setting.</Trans>
            </Typography>

            <Typography variant="subtitle2" id="language-label" sx={{ mt: 2 }}>
              <Trans>Language</Trans>
            </Typography>
            <ToggleButtonGroup
              exclusive
              fullWidth
              color="primary"
              aria-labelledby="language-label"
              value={i18n.locale}
              onChange={(_e, value: Locale | null) => value && void activateLocale(value)}
            >
              {/* Language names are shown in their own language so they're recognizable in any locale */}
              {(Object.entries(LOCALES) as [Locale, string][]).map(([locale, name]) => (
                <ToggleButton key={locale} value={locale} lang={locale}>
                  {name}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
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
