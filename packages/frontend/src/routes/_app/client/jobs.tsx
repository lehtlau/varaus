import { Trans, useLingui } from '@lingui/react/macro'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useMemo, useState, type FormEvent } from 'react'
import { siteJobsQuery, sitesQuery, useCreateJob } from '../../../api/hooks'
import { JobCalendar } from '../../../components/JobCalendar'
import { JobDetails, JobStatusChip } from '../../../components/JobDetails'
import { JobFilters } from '../../../components/JobFilters'
import { matchesFilters, NO_FILTERS, type JobFilterValue } from '../../../lib/jobFilters'
import { PageHeader } from '../../../components/PageHeader'
import { localInputToIso, toDate } from '../../../lib/date'
import { requireRole } from '../../../lib/guards'

export const Route = createFileRoute('/_app/client/jobs')({
  beforeLoad: requireRole('CLIENT'),
  validateSearch: (search: Record<string, unknown>): { site?: number } => {
    const site = Number(search.site)
    return Number.isInteger(site) && site > 0 ? { site } : {}
  },
  component: ClientJobsPage,
})

const EMPTY = { type: '', start: '', end: '' }

function ClientJobsPage() {
  const { site: selectedSite } = Route.useSearch()
  const { t } = useLingui()
  const navigate = useNavigate({ from: Route.fullPath })
  const sites = useQuery(sitesQuery)
  const siteId = selectedSite ?? sites.data?.[0]?.id
  const site = sites.data?.find((s) => s.id === siteId)
  const jobs = useQuery({ ...siteJobsQuery(siteId ?? 0), enabled: siteId != null })
  const createJob = useCreateJob()
  const [form, setForm] = useState(EMPTY)
  const [openJobId, setOpenJobId] = useState<number | null>(null)
  const openJob = jobs.data?.find((j) => j.id === openJobId)
  const [showAvailable, setShowAvailable] = useState(true)
  const [showTaken, setShowTaken] = useState(true)
  const [filters, setFilters] = useState<JobFilterValue>(NO_FILTERS)

  const jobTypes = useMemo(
    () => [...new Set((jobs.data ?? []).map((j) => j.type))].sort((a, b) => a.localeCompare(b)),
    [jobs.data],
  )

  const visibleJobs = (jobs.data ?? []).filter(
    (j) => (j.workerId == null ? showAvailable : showTaken) && matchesFilters(j, filters),
  )

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (siteId == null) return
    createJob.mutate(
      {
        siteId,
        job: {
          type: form.type,
          jobStartTime: localInputToIso(form.start),
          jobEndTime: localInputToIso(form.end),
        },
      },
      { onSuccess: () => setForm(EMPTY) },
    )
  }

  if (sites.data?.length === 0) {
    return (
      <>
        <PageHeader title={t`Jobs`} />
        <Alert
          severity="info"
          action={
            <Button component={Link} to="/client/sites" color="inherit" size="small">
              <Trans>Create site</Trans>
            </Button>
          }
        >
          <Trans>Jobs are posted for a site. Create a site first.</Trans>
        </Alert>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={t`Jobs`}
        subtitle={t`Post jobs for your sites. Workers pick them up from their calendar.`}
      />
      <Box
        sx={{
          display: 'grid',
          gap: 3,
          gridTemplateColumns: { xs: '1fr', md: '340px 1fr' },
          alignItems: 'start',
        }}
      >
        <Stack sx={{ gap: 3 }}>
          <TextField
            select
            label={t`Site`}
            value={siteId ?? ''}
            onChange={(e) => navigate({ search: { site: Number(e.target.value) } })}
            disabled={!sites.data}
          >
            {sites.data?.map((s) => (
              <MenuItem key={s.id} value={s.id}>
                {s.name}
              </MenuItem>
            ))}
          </TextField>
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 2 }}>
                <Trans>New job</Trans>
              </Typography>
              <Stack component="form" onSubmit={onSubmit} sx={{ gap: 2 }}>
                {createJob.isError && <Alert severity="error">{createJob.error.message}</Alert>}
                {createJob.isSuccess && (
                  <Alert severity="success">
                    <Trans>Job posted.</Trans>
                  </Alert>
                )}
                <TextField
                  label={t`Type`}
                  placeholder={t`e.g. cleaning`}
                  required
                  value={form.type}
                  onChange={set('type')}
                  slotProps={{ htmlInput: { maxLength: 64 } }}
                />
                <TextField
                  label={t`Starts`}
                  type="datetime-local"
                  required
                  value={form.start}
                  onChange={set('start')}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
                <TextField
                  label={t`Ends`}
                  type="datetime-local"
                  required
                  value={form.end}
                  onChange={set('end')}
                  slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: { min: form.start || undefined },
                  }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  loading={createJob.isPending}
                  disabled={siteId == null}
                >
                  <Trans>Post job</Trans>
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Stack>

        <Box>
          {jobs.isError && <Alert severity="error">{jobs.error.message}</Alert>}
          <Stack
            direction="row"
            sx={{
              mb: 1,
              alignItems: 'center',
              justifyContent: 'flex-end',
              flexWrap: 'wrap',
              columnGap: 1,
            }}
          >
            <FormControlLabel
              control={
                <Checkbox
                  checked={showAvailable}
                  onChange={(e) => setShowAvailable(e.target.checked)}
                />
              }
              label={t`Available jobs`}
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={showTaken}
                  onChange={(e) => setShowTaken(e.target.checked)}
                  color="info"
                />
              }
              label={t`Taken jobs`}
            />
            <JobFilters types={jobTypes} value={filters} onChange={setFilters} />
          </Stack>
          <JobCalendar
            items={visibleJobs.map((j) => ({
              id: j.id,
              start: toDate(j.jobStartTime),
              label: j.type,
              color: j.workerId == null ? 'primary' : 'info',
            }))}
            onSelect={setOpenJobId}
          />
          <Typography variant="caption" color="text.secondary">
            <Trans>Orange: open · Blue: taken by a worker</Trans>
          </Typography>
        </Box>
      </Box>

      <Dialog open={openJob != null} onClose={() => setOpenJobId(null)} fullWidth maxWidth="xs">
        {openJob && (
          <>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ flex: 1 }}>{openJob.type}</Box>
              <JobStatusChip job={openJob} />
            </DialogTitle>
            <DialogContent>
              <JobDetails job={openJob} site={site} />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setOpenJobId(null)}>
                <Trans>Close</Trans>
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  )
}
