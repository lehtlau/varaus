import { Plural, Trans, useLingui } from '@lingui/react/macro'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import ViewListOutlined from '@mui/icons-material/ViewListOutlined'
import Alert from '@mui/material/Alert'
import Checkbox from '@mui/material/Checkbox'
import FormControlLabel from '@mui/material/FormControlLabel'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Tooltip from '@mui/material/Tooltip'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { adminJobsQuery, adminSitesQuery, workersQuery } from '../../../api/hooks'
import { AdminJobDialog } from '../../../components/AdminJobDialog'
import { JobCalendar } from '../../../components/JobCalendar'
import { JobFilters } from '../../../components/JobFilters'
import { JobList } from '../../../components/JobList'
import { PageHeader } from '../../../components/PageHeader'
import { toDate } from '../../../lib/date'
import { requireRole } from '../../../lib/guards'
import { matchesFilters, NO_FILTERS, type JobFilterValue } from '../../../lib/jobFilters'

type View = 'list' | 'calendar'

export const Route = createFileRoute('/_app/admin/jobs')({
  beforeLoad: requireRole('ADMIN'),
  validateSearch: (search: Record<string, unknown>): { view?: 'calendar' } =>
    search.view === 'calendar' ? { view: 'calendar' } : {},
  component: WorkCalendarPage,
})

function WorkCalendarPage() {
  const { t } = useLingui()
  const jobs = useQuery(adminJobsQuery)
  const sites = useQuery(adminSitesQuery)
  const workers = useQuery(workersQuery)
  const { view = 'list' } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const [showOpen, setShowOpen] = useState(true)
  const [showTaken, setShowTaken] = useState(true)
  const [filters, setFilters] = useState<JobFilterValue>(NO_FILTERS)
  // Kept as an id so the dialog shows fresh data after assigning or removing a worker
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const selected = jobs.data?.find((j) => j.id === selectedId) ?? null

  const sitesById = useMemo(() => new Map((sites.data ?? []).map((s) => [s.id, s])), [sites.data])
  const workerNames = useMemo(
    () => new Map((workers.data ?? []).map((w) => [w.id, w.name])),
    [workers.data],
  )
  const jobTypes = useMemo(
    () => [...new Set((jobs.data ?? []).map((j) => j.type))].sort((a, b) => a.localeCompare(b)),
    [jobs.data],
  )

  const all = jobs.data ?? []
  const openCount = all.filter((j) => j.workerId == null).length
  const visible = all
    .filter((job) => (job.workerId == null ? showOpen : showTaken))
    .filter((job) => matchesFilters(job, filters))

  const error = jobs.error ?? sites.error ?? workers.error

  return (
    <>
      <PageHeader
        title={t`Work calendar`}
        subtitle={t`All jobs across every site. Open an unassigned job to see which workers are free.`}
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
          {jobs.data ? (
            <>
              <Plural value={all.length} one="# job" other="# jobs" />
              {' · '}
              <Plural value={openCount} one="# open" other="# open" />
            </>
          ) : (
            <Trans>Loading…</Trans>
          )}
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
            sites={sites.data ?? []}
            value={filters}
            onChange={setFilters}
          />
          <ToggleButtonGroup
            size="small"
            exclusive
            value={view}
            onChange={(_, v: View | null) => {
              if (v) navigate({ search: v === 'list' ? {} : { view: v }, replace: true })
            }}
            aria-label={t`View`}
          >
            <ToggleButton value="list" aria-label={t`List view`}>
              <Tooltip title={t`List view`}>
                <ViewListOutlined fontSize="small" />
              </Tooltip>
            </ToggleButton>
            <ToggleButton value="calendar" aria-label={t`Calendar view`}>
              <Tooltip title={t`Calendar view`}>
                <CalendarMonthOutlined fontSize="small" />
              </Tooltip>
            </ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Stack>

      {view === 'list' ? (
        <JobList
          key={JSON.stringify([showOpen, showTaken, filters])}
          entries={visible.map((job) => ({ job, mine: false }))}
          sites={sitesById}
          workers={workerNames}
          onSelect={({ job }) => setSelectedId(job.id)}
        />
      ) : (
        <JobCalendar
          items={visible.map((job) => ({
            id: job.id,
            start: toDate(job.jobStartTime),
            label: job.type,
            color: job.workerId == null ? 'primary' : 'info',
          }))}
          onSelect={setSelectedId}
        />
      )}

      <AdminJobDialog
        job={selected}
        site={selected && (sitesById.get(selected.siteId) ?? (sites.isPending ? undefined : null))}
        workerName={selected?.workerId != null ? workerNames.get(selected.workerId) : undefined}
        onClose={() => setSelectedId(null)}
      />
    </>
  )
}
