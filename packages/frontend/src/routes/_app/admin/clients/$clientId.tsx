import { Trans, useLingui } from '@lingui/react/macro'
import ArrowBack from '@mui/icons-material/ArrowBack'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import Divider from '@mui/material/Divider'
import FormControlLabel from '@mui/material/FormControlLabel'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { useMemo, useState, type ReactNode } from 'react'
import { adminJobsQuery, adminSitesQuery, clientsQuery, workersQuery } from '../../../../api/hooks'
import { AdminJobDialog } from '../../../../components/AdminJobDialog'
import { ButtonLink } from '../../../../components/ButtonLink'
import { JobFilters } from '../../../../components/JobFilters'
import { JobList } from '../../../../components/JobList'
import { requireRole } from '../../../../lib/guards'
import { matchesFilters, NO_FILTERS, type JobFilterValue } from '../../../../lib/jobFilters'

export const Route = createFileRoute('/_app/admin/clients/$clientId')({
  beforeLoad: requireRole('ADMIN'),
  component: ClientPage,
})

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Stack sx={{ minWidth: 0 }}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
        {children}
      </Typography>
    </Stack>
  )
}

function ClientPage() {
  const { t } = useLingui()
  const clientId = Number(Route.useParams().clientId)
  const clients = useQuery(clientsQuery)
  const jobs = useQuery(adminJobsQuery)
  const sites = useQuery(adminSitesQuery)
  const workers = useQuery(workersQuery)
  const [showOpen, setShowOpen] = useState(true)
  const [showTaken, setShowTaken] = useState(true)
  const [filters, setFilters] = useState<JobFilterValue>(NO_FILTERS)
  // Kept as an id so the dialog shows fresh data after assigning or removing a worker
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const client = clients.data?.find((c) => c.id === clientId)
  const clientSites = useMemo(
    () => (sites.data ?? []).filter((s) => s.clientId === clientId),
    [sites.data, clientId],
  )
  const sitesById = useMemo(() => new Map(clientSites.map((s) => [s.id, s])), [clientSites])
  const clientJobs = useMemo(
    () => (jobs.data ?? []).filter((j) => sitesById.has(j.siteId)),
    [jobs.data, sitesById],
  )
  const workerNames = useMemo(
    () => new Map((workers.data ?? []).map((w) => [w.id, w.name])),
    [workers.data],
  )
  const jobTypes = useMemo(
    () => [...new Set(clientJobs.map((j) => j.type))].sort((a, b) => a.localeCompare(b)),
    [clientJobs],
  )

  const visible = clientJobs
    .filter((job) => (job.workerId == null ? showOpen : showTaken))
    .filter((job) => matchesFilters(job, filters))
  const selected = clientJobs.find((j) => j.id === selectedId) ?? null
  // Counted from the job list so they follow assignments made in the dialog straight away
  const openCount = clientJobs.filter((j) => j.workerId == null).length
  const loaded = jobs.data != null && sites.data != null

  const error = clients.error ?? jobs.error ?? sites.error ?? workers.error

  return (
    <Stack sx={{ gap: 3 }}>
      <Box>
        <ButtonLink to="/admin/clients" startIcon={<ArrowBack />} size="small">
          <Trans>All clients</Trans>
        </ButtonLink>
      </Box>
      {error && <Alert severity="error">{error.message}</Alert>}

      {clients.isPending ? (
        <Skeleton variant="rounded" height={160} />
      ) : !client ? (
        <Alert severity="warning">
          <Trans>This client was not found.</Trans>
        </Alert>
      ) : (
        <>
          <Card variant="outlined">
            <CardContent>
              <Stack sx={{ gap: 2 }}>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 2, minWidth: 0 }}>
                  <Avatar sx={{ width: 56, height: 56, fontSize: 24 }}>
                    {client.name.charAt(0).toUpperCase()}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h5" noWrap>
                      {client.name}
                    </Typography>
                    <Typography color="text.secondary" noWrap>
                      @{client.username} · {client.email}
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
                  <Stat label={t`Sites`}>{loaded ? clientSites.length : '–'}</Stat>
                  <Stat label={t`Jobs`}>{loaded ? clientJobs.length : '–'}</Stat>
                  <Stat label={t`Open`}>{loaded ? openCount : '–'}</Stat>
                  <Stat label={t`Taken`}>{loaded ? clientJobs.length - openCount : '–'}</Stat>
                </Box>
              </Stack>
            </CardContent>
          </Card>

          <Stack sx={{ gap: 1 }}>
            <Stack
              direction="row"
              sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}
            >
              <Typography variant="h6">
                <Trans>Jobs</Trans>
              </Typography>
              <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', columnGap: 1 }}>
                <FormControlLabel
                  control={
                    <Checkbox checked={showOpen} onChange={(e) => setShowOpen(e.target.checked)} />
                  }
                  label={t`Open`}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={showTaken}
                      onChange={(e) => setShowTaken(e.target.checked)}
                      color="info"
                    />
                  }
                  label={t`Taken`}
                />
                <JobFilters
                  types={jobTypes}
                  sites={clientSites}
                  value={filters}
                  onChange={setFilters}
                />
              </Stack>
            </Stack>
            {loaded ? (
              <JobList
                key={JSON.stringify([showOpen, showTaken, filters])}
                entries={visible.map((job) => ({ job, mine: false }))}
                sites={sitesById}
                workers={workerNames}
                onSelect={({ job }) => setSelectedId(job.id)}
              />
            ) : (
              <Skeleton variant="rounded" height={240} />
            )}
          </Stack>
        </>
      )}

      <AdminJobDialog
        job={selected}
        site={selected && sitesById.get(selected.siteId)}
        workerName={selected?.workerId != null ? workerNames.get(selected.workerId) : undefined}
        onClose={() => setSelectedId(null)}
      />
    </Stack>
  )
}
