import { useLingui } from '@lingui/react/macro'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Divider from '@mui/material/Divider'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { Link, useLocation } from '@tanstack/react-router'
import { Fragment } from 'react'
import { FEATURES, ROLE_LABEL, type Role } from '../lib/roles'

/**
 * Pill shown after sign-in: the user's role followed by every function available to it.
 * Each segment navigates to that function.
 */
export function FeaturePill({ role }: { role: Role }) {
  const { pathname } = useLocation()
  const features = FEATURES[role]
  const { t, i18n } = useLingui()

  return (
    <Box
      component="nav"
      aria-label={t`Available functions`}
      sx={{
        display: 'flex',
        alignItems: 'center',
        borderRadius: 999,
        border: 1,
        borderColor: 'primary.main',
        overflow: 'hidden',
        maxWidth: '100%',
        overflowX: 'auto',
      }}
    >
      <Typography
        variant="caption"
        sx={{
          px: 1.5,
          py: 0.75,
          fontWeight: 700,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
          whiteSpace: 'nowrap',
          textTransform: 'uppercase',
          letterSpacing: 0.5,
        }}
      >
        {i18n._(ROLE_LABEL[role])}
      </Typography>
      {features.map((feature, i) => {
        const active = pathname.startsWith(feature.to)
        const Icon = feature.icon
        return (
          <Fragment key={feature.key}>
            {i > 0 && <Divider orientation="vertical" flexItem />}
            <Tooltip title={i18n._(feature.description)}>
              <ButtonBase
                component={Link}
                to={feature.to}
                sx={{
                  gap: 0.75,
                  px: 1.5,
                  py: 0.75,
                  fontSize: 14,
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                  color: active ? 'primary.main' : 'text.primary',
                  bgcolor: active ? 'action.selected' : 'transparent',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Icon fontSize="small" />
                {i18n._(feature.label)}
              </ButtonBase>
            </Tooltip>
          </Fragment>
        )
      })}
    </Box>
  )
}
