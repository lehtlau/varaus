import { Trans, useLingui } from '@lingui/react/macro'
import FilterList from '@mui/icons-material/FilterList'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import Divider from '@mui/material/Divider'
import FormControlLabel from '@mui/material/FormControlLabel'
import Popover from '@mui/material/Popover'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { Fragment, useState } from 'react'
import { countFilters, NO_FILTERS, type JobFilterValue } from '../lib/jobFilters'

/**
 * "Filters" button that opens a popover for showing past jobs and picking job types and
 * (optionally) sites.
 * Selections are drafted inside the popover and only committed with Apply; the button
 * shows how many are applied.
 */
export function JobFilters({
  types,
  sites,
  value,
  onChange,
}: {
  types: string[]
  /** Omit to hide the site section. */
  sites?: { id: number; name: string; address: string }[]
  value: JobFilterValue
  onChange: (value: JobFilterValue) => void
}) {
  const { t } = useLingui()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [draft, setDraft] = useState<JobFilterValue>(value)
  const count = countFilters(value)

  const toggle = <K extends 'types' | 'sites'>(key: K, item: JobFilterValue[K][number]) =>
    setDraft((d) => {
      const list = d[key] as (typeof item)[]
      return {
        ...d,
        [key]: list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
      }
    })

  const sections = [
    {
      key: 'types' as const,
      title: t`Job types`,
      empty: t`No job types yet.`,
      options: types.map((type) => ({
        checked: draft.types.includes(type),
        onToggle: () => toggle('types', type),
        label: type,
        secondary: undefined as string | undefined,
        id: type,
      })),
    },
    ...(sites
      ? [
          {
            key: 'sites' as const,
            title: t`Sites`,
            empty: t`No sites yet.`,
            options: sites.map((site) => ({
              checked: draft.sites.includes(site.id),
              onToggle: () => toggle('sites', site.id),
              label: site.name,
              secondary: site.address as string | undefined,
              id: String(site.id),
            })),
          },
        ]
      : []),
  ]

  return (
    <>
      <Button
        variant={count > 0 ? 'contained' : 'outlined'}
        size="small"
        startIcon={<FilterList />}
        onClick={(e) => {
          setDraft(value)
          setAnchor(e.currentTarget)
        }}
        aria-haspopup="dialog"
      >
        {count > 0 ? t`Filters (${count})` : t`Filters`}
      </Button>
      <Popover
        open={anchor != null}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Stack sx={{ p: 2, width: 300, maxWidth: 'calc(100vw - 32px)', gap: 1 }}>
          <FormControlLabel
            control={
              <Switch
                size="small"
                checked={draft.showPast}
                onChange={(e) => setDraft((d) => ({ ...d, showPast: e.target.checked }))}
              />
            }
            label={t`Show past jobs`}
            sx={{ ml: 0, gap: 1 }}
          />
          {sections.map((section) => (
            <Fragment key={section.key}>
              <Divider sx={{ my: 0.5 }} />
              <Typography variant="subtitle2">{section.title}</Typography>
              {section.options.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  {section.empty}
                </Typography>
              ) : (
                <Stack sx={{ maxHeight: 220, overflowY: 'auto' }}>
                  {section.options.map((o) => (
                    <FormControlLabel
                      key={o.id}
                      sx={{ alignItems: o.secondary ? 'flex-start' : 'center' }}
                      control={
                        <Checkbox
                          size="small"
                          checked={o.checked}
                          onChange={o.onToggle}
                          sx={o.secondary ? { pt: 0.5 } : undefined}
                        />
                      }
                      label={
                        o.secondary ? (
                          <Stack sx={{ py: 0.5 }}>
                            <Typography variant="body2">{o.label}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {o.secondary}
                            </Typography>
                          </Stack>
                        ) : (
                          o.label
                        )
                      }
                    />
                  ))}
                </Stack>
              )}
            </Fragment>
          ))}
          <Stack direction="row" sx={{ justifyContent: 'flex-end', gap: 1, mt: 1 }}>
            <Button
              size="small"
              onClick={() => setDraft(NO_FILTERS)}
              disabled={countFilters(draft) === 0}
            >
              <Trans>Clear</Trans>
            </Button>
            <Button
              size="small"
              variant="contained"
              onClick={() => {
                onChange(draft)
                setAnchor(null)
              }}
            >
              <Trans>Apply</Trans>
            </Button>
          </Stack>
        </Stack>
      </Popover>
    </>
  )
}
