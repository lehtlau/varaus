import { Trans, useLingui } from '@lingui/react/macro'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CircularProgress from '@mui/material/CircularProgress'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemIcon from '@mui/material/ListItemIcon'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { sitesQuery, useCreateSite } from '../../../api/hooks'
import { ButtonLink } from '../../../components/ButtonLink'
import { PageHeader } from '../../../components/PageHeader'
import { formatRange, localInputToIso } from '../../../lib/date'
import { requireRole } from '../../../lib/guards'

export const Route = createFileRoute('/_app/client/sites')({
  beforeLoad: requireRole('CLIENT'),
  component: SitesPage,
})

const EMPTY = { name: '', address: '', start: '', end: '' }

function SitesPage() {
  const sites = useQuery(sitesQuery)
  const { t } = useLingui()
  const createSite = useCreateSite()
  const [form, setForm] = useState(EMPTY)

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    createSite.mutate(
      {
        name: form.name,
        address: form.address,
        jobStartTime: form.start ? localInputToIso(form.start) : undefined,
        jobEndTime: form.end ? localInputToIso(form.end) : undefined,
      },
      { onSuccess: () => setForm(EMPTY) },
    )
  }

  return (
    <>
      <PageHeader
        title={t`Sites`}
        subtitle={t`Places where work happens. Jobs are always posted for a site.`}
      />
      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: '380px 1fr' },
          alignItems: 'start',
        }}
      >
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2 }}>
              <Trans>New site</Trans>
            </Typography>
            <Stack component="form" onSubmit={onSubmit} sx={{ gap: 2 }}>
              {createSite.isError && <Alert severity="error">{createSite.error.message}</Alert>}
              <TextField label={t`Name`} required value={form.name} onChange={set('name')} />
              <TextField
                label={t`Address`}
                required
                value={form.address}
                onChange={set('address')}
              />
              <TextField
                label={t`Available from (optional)`}
                type="datetime-local"
                value={form.start}
                onChange={set('start')}
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label={t`Available until (optional)`}
                type="datetime-local"
                value={form.end}
                onChange={set('end')}
                slotProps={{
                  inputLabel: { shrink: true },
                  htmlInput: { min: form.start || undefined },
                }}
              />
              <Button type="submit" variant="contained" loading={createSite.isPending}>
                <Trans>Create site</Trans>
              </Button>
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h6">
              <Trans>Your sites</Trans>
            </Typography>
            {sites.isPending && <CircularProgress size={24} sx={{ mt: 2 }} />}
            {sites.isError && <Alert severity="error">{sites.error.message}</Alert>}
            {sites.data?.length === 0 && (
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                <Trans>No sites yet. Create your first one.</Trans>
              </Typography>
            )}
            <List>
              {sites.data?.map((site) => (
                <ListItem
                  key={site.id}
                  divider
                  secondaryAction={
                    <ButtonLink to="/client/jobs" search={{ site: site.id }} size="small">
                      <Trans>Jobs</Trans>
                    </ButtonLink>
                  }
                >
                  <ListItemIcon>
                    <PlaceOutlined color="primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary={site.name}
                    secondary={
                      site.address +
                      (site.jobStartTime && site.jobEndTime
                        ? ` · ${formatRange(site.jobStartTime, site.jobEndTime)}`
                        : '')
                    }
                  />
                </ListItem>
              ))}
            </List>
          </CardContent>
        </Card>
      </Box>
    </>
  )
}
