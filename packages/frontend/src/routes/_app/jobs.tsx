import { Plural, Trans, useLingui } from '@lingui/react/macro'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import DirectionsCarOutlined from '@mui/icons-material/DirectionsCarOutlined'
import ViewListOutlined from '@mui/icons-material/ViewListOutlined'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Checkbox from '@mui/material/Checkbox'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import FormControlLabel from '@mui/material/FormControlLabel'
import Snackbar from '@mui/material/Snackbar'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import useMediaQuery from '@mui/material/useMediaQuery'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { lazy, Suspense, useMemo, useState } from 'react'
import {
  availableJobsQuery,
  jobSiteQuery,
  jobSitesQuery,
  myJobsQuery,
  useTakeJob,
} from '../../api/hooks'
import { ApiError } from '../../api/client'
import type { Job } from '../../api/types'
import { JobCalendar } from '../../components/JobCalendar'
import { JobDetails, JobStatusChip } from '../../components/JobDetails'
import { JobFilters } from '../../components/JobFilters'
import { JobList } from '../../components/JobList'
import { matchesFilters, NO_FILTERS, type JobFilterValue } from '../../lib/jobFilters'
import { PageHeader } from '../../components/PageHeader'
import { toDate } from '../../lib/date'
import { requireRole } from '../../lib/guards'

// three.js is large, so the map view is only downloaded when it's opened
const JobMap = lazy(() => import('../../components/JobMap').then((m) => ({ default: m.JobMap })))

type JobView = 'calendar' | 'list' | 'map'

export const Route = createFileRoute('/_app/jobs')({
  beforeLoad: requireRole('USER'),
  validateSearch: (search: Record<string, unknown>): { view?: 'list' | 'map' } =>
    search.view === 'list' || search.view === 'map' ? { view: search.view } : {},
  component: JobCalendarPage,
})

function JobCalendarPage() {
  const available = useQuery(availableJobsQuery)
  const { t } = useLingui()
  const { view: requestedView = 'calendar' } = Route.useSearch()
  // The map is driven with the keyboard, so it's only offered on wide screens with a mouse
  const isDesktop = useMediaQuery((theme) => `${theme.breakpoints.up('md')} and (pointer: fine)`)
  const view: JobView = requestedView === 'map' && !isDesktop ? 'calendar' : requestedView
  const navigate = useNavigate({ from: Route.fullPath })
  const mine = useQuery(myJobsQuery)
  const jobSites = useQuery(jobSitesQuery)
  const takeJob = useTakeJob()
  const [showMine, setShowMine] = useState(true)
  const [showAvailable, setShowAvailable] = useState(true)
  const [filters, setFilters] = useState<JobFilterValue>(NO_FILTERS)
  const [selected, setSelected] = useState<{ job: Job; mine: boolean } | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const site = useQuery({
    ...jobSiteQuery(selected?.job.id ?? 0),
    enabled: selected != null,
  })

  const jobTypes = useMemo(
    () =>
      [...new Set([...(available.data ?? []), ...(mine.data ?? [])].map((j) => j.type))].sort(
        (a, b) => a.localeCompare(b),
      ),
    [available.data, mine.data],
  )

  const jobs = [
    ...(showAvailable ? (available.data ?? []).map((job) => ({ job, mine: false })) : []),
    ...(showMine ? (mine.data ?? []).map((job) => ({ job, mine: true })) : []),
  ].filter(({ job }) => matchesFilters(job, filters))

  const sitesById = useMemo(
    () => new Map((jobSites.data ?? []).map((s) => [s.id, s])),
    [jobSites.data],
  )

  const onTake = (job: Job) => {
    takeJob.mutate(job.id, {
      onSuccess: () => {
        setSelected(null)
        const jobType = job.type
        setToast(t`You took "${jobType}".`)
      },
    })
  }

  const error = available.error ?? mine.error

  return (
    <>
      <PageHeader
        title={t`Job calendar`}
        subtitle={t`Open jobs are shown in orange. Pick one to take it.`}
      />
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error.message}
        </Alert>
      )}
      <Stack
        direction="row"
        sx={{ mb: 1, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <Typography variant="body2" color="text.secondary">
          {available.data ? (
            <Plural value={available.data.length} one="# open job" other="# open jobs" />
          ) : (
            <Trans>Loading…</Trans>
          )}
        </Typography>
        <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', columnGap: 1 }}>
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
                checked={showMine}
                onChange={(e) => setShowMine(e.target.checked)}
                color="success"
              />
            }
            label={t`Show my jobs`}
          />
          <JobFilters
            types={jobTypes}
            sites={jobSites.data ?? []}
            value={filters}
            onChange={setFilters}
          />
          <ToggleButtonGroup
            size="small"
            exclusive
            value={view}
            onChange={(_, v: JobView | null) => {
              if (v) navigate({ search: v === 'calendar' ? {} : { view: v }, replace: true })
            }}
            aria-label={t`View`}
          >
            <ToggleButton value="calendar" aria-label={t`Calendar view`}>
              <Tooltip title={t`Calendar view`}>
                <CalendarMonthOutlined fontSize="small" />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="list" aria-label={t`List view`}>
              <Tooltip title={t`List view`}>
                <ViewListOutlined fontSize="small" />
              </Tooltip>
            </ToggleButton>
            {isDesktop && (
              <ToggleButton value="map" aria-label={t`Map view`}>
                <Tooltip title={t`Map view`}>
                  <DirectionsCarOutlined fontSize="small" />
                </Tooltip>
              </ToggleButton>
            )}
          </ToggleButtonGroup>
        </Stack>
      </Stack>
      {view === 'map' ? (
        <Suspense
          fallback={
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          }
        >
          <JobMap entries={jobs} sites={sitesById} onSelect={setSelected} />
        </Suspense>
      ) : view === 'list' ? (
        <JobList
          key={JSON.stringify([showAvailable, showMine, filters])}
          entries={jobs}
          sites={sitesById}
          onSelect={setSelected}
        />
      ) : (
        <JobCalendar
          items={jobs.map(({ job, mine }) => ({
            id: job.id,
            start: toDate(job.jobStartTime),
            label: job.type,
            color: mine ? 'success' : 'primary',
          }))}
          onSelect={(id) => setSelected(jobs.find((j) => j.job.id === id) ?? null)}
        />
      )}

      <Dialog
        open={selected != null}
        onClose={() => {
          setSelected(null)
          takeJob.reset()
        }}
        fullWidth
        maxWidth="xs"
      >
        {selected && (
          <>
            <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ flex: 1 }}>{selected.job.type}</Box>
              <JobStatusChip job={selected.job} mine={selected.mine} />
            </DialogTitle>
            <DialogContent>
              {takeJob.isError && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {takeJob.error instanceof ApiError && takeJob.error.status === 409
                    ? t`Someone else already took this job.`
                    : takeJob.error instanceof ApiError && takeJob.error.status === 403
                      ? t`You already have a job during this time.`
                      : takeJob.error.message}
                </Alert>
              )}
              <JobDetails job={selected.job} site={site.isError ? null : site.data} />
            </DialogContent>
            <DialogActions>
              <Button
                onClick={() => {
                  setSelected(null)
                  takeJob.reset()
                }}
              >
                <Trans>Close</Trans>
              </Button>
              {!selected.mine && (
                <Button
                  variant="contained"
                  loading={takeJob.isPending}
                  disabled={takeJob.isError}
                  onClick={() => onTake(selected.job)}
                >
                  <Trans>Take job</Trans>
                </Button>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>

      <Snackbar open={toast != null} autoHideDuration={4000} onClose={() => setToast(null)}>
        <Alert severity="success" variant="filled" onClose={() => setToast(null)}>
          {toast}
        </Alert>
      </Snackbar>
    </>
  )
}
