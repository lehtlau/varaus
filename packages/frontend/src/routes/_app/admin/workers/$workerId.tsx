import { Plural, Trans, useLingui } from '@lingui/react/macro'
import ArrowBack from '@mui/icons-material/ArrowBack'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState, type ReactNode } from 'react'
import { adminJobsQuery, adminSitesQuery, workersQuery } from '../../../../api/hooks'
import type { Job } from '../../../../api/types'
import { ButtonLink } from '../../../../components/ButtonLink'
import { JobCalendar } from '../../../../components/JobCalendar'
import { JobDetails } from '../../../../components/JobDetails'
import { toDate } from '../../../../lib/date'
import { requireRole } from '../../../../lib/guards'
import { useFormatHours } from '../../../../lib/hours'

export const Route = createFileRoute('/_app/admin/workers/$workerId')({
  beforeLoad: requireRole('ADMIN'),
  component: WorkerPage,
})

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack sx={{ minWidth: 0 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{children}</Typography>
    </Stack>
  )
}

function WorkerPage() {
  const { t } = useLingui()
  const workerId = Number(Route.useParams().workerId)
  const workers = useQuery(workersQuery)
  const jobs = useQuery(adminJobsQuery)
  const sites = useQuery(adminSitesQuery)
  const hours = useFormatHours()
  const [selected, setSelected] = useState<Job | null>(null)

  const worker = workers.data?.find((w) => w.id === workerId)
  const workerJobs = useMemo(
    () => (jobs.data ?? []).filter((j) => j.workerId === workerId),
    [jobs.data, workerId],
  )
  // Fixed per mount: splits the jobs into done and upcoming
  const [now] = useState(() => Date.now())
  const upcoming = workerJobs.filter((j) => toDate(j.jobStartTime).getTime() > now).length
  const sitesById = useMemo(() => new Map((sites.data ?? []).map((s) => [s.id, s])), [sites.data])

  const error = workers.error ?? jobs.error ?? sites.error

  return (
    <Stack sx={{ gap: 3 }}>
      <Box>
        <ButtonLink to="/admin/workers" startIcon={<ArrowBack />} size="small">
          <Trans>All workers</Trans>
        </ButtonLink>
      </Box>
      {error && <Alert severity="error">{error.message}</Alert>}

      {workers.isPending ? (
        <Skeleton variant="rounded" height={160} />
      ) : !worker ? (
        <Alert severity="warning">
          <Trans>This worker was not found.</Trans>
        </Alert>
      ) : (
        <>
          <Card variant="outlined">
            <CardContent>
              <Stack sx={{ gap: 2 }}>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 2, minWidth: 0 }}>
                  <Avatar sx={{ width: 56, height: 56, fontSize: 24 }}>
                    {worker.name.charAt(0).toUpperCase()}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h5" noWrap>
                      {worker.name}
                    </Typography>
                    <Typography color="text.secondary" noWrap>
                      @{worker.username} · {worker.email}
                    </Typography>
                  </Box>
                </Stack>
                <Divider />
                <Box
                  sx={{
                    display: 'grid',
                    gap: 2,
                    gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(4, 1fr)' },
                  }}
                >
                  <Stat label={t`Last week`}>{hours(worker.hoursLastWeek)}</Stat>
                  <Stat label={t`Last month`}>{hours(worker.hoursLastMonth)}</Stat>
                  <Stat label={t`Upcoming jobs`}>{jobs.data ? upcoming : '–'}</Stat>
                  <Stat label={t`User ID`}>#{worker.id}</Stat>
                </Box>
              </Stack>
            </CardContent>
          </Card>

          <Stack sx={{ gap: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {jobs.data ? (
                <Plural value={workerJobs.length} one="# job taken" other="# jobs taken" />
              ) : (
                <Trans>Loading…</Trans>
              )}
            </Typography>
            <JobCalendar
              items={workerJobs.map((job) => ({
                id: job.id,
                start: toDate(job.jobStartTime),
                label: job.type,
                color: 'info',
              }))}
              onSelect={(id) => setSelected(workerJobs.find((j) => j.id === id) ?? null)}
            />
          </Stack>
        </>
      )}

      <Dialog open={selected != null} onClose={() => setSelected(null)} fullWidth maxWidth="xs">
        {selected && (
          <>
            <DialogTitle>{selected.type}</DialogTitle>
            <DialogContent>
              <JobDetails
                job={selected}
                site={sitesById.get(selected.siteId) ?? (sites.isPending ? undefined : null)}
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setSelected(null)}>
                <Trans>Close</Trans>
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Stack>
  )
}
