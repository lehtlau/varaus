import { Trans } from '@lingui/react/macro'
import PersonOutlined from '@mui/icons-material/PersonOutlined'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Pagination from '@mui/material/Pagination'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import type { Job } from '../api/types'
import { formatRange, toDate } from '../lib/date'
import { JobStatusChip } from './JobDetails'

const PAGE_SIZE = 10

export interface JobListEntry {
  job: Job
  mine: boolean
}

/**
 * Paginated list of jobs sorted by start time; clicking one calls `onSelect`.
 * Give it a `key` that changes with the filters so it returns to the first page.
 */
export function JobList({
  entries,
  sites,
  workers,
  onSelect,
}: {
  entries: JobListEntry[]
  sites: Map<number, { name: string; address: string }>
  /** Worker names by id. When given, taken jobs show who took them. */
  workers?: Map<number, string>
  onSelect: (entry: JobListEntry) => void
}) {
  const [page, setPage] = useState(1)
  // Fixed per mount: only used to dim finished jobs
  const [now] = useState(() => Date.now())
  const sorted = [...entries].sort(
    (a, b) => toDate(a.job.jobStartTime).getTime() - toDate(b.job.jobStartTime).getTime(),
  )
  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  // Jobs can disappear (taken by someone else) and leave the page past the end
  const current = Math.min(page, pageCount)
  const visible = sorted.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  return (
    <Paper variant="outlined">
      {sorted.length === 0 ? (
        <Typography color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
          <Trans>No jobs match the filters.</Trans>
        </Typography>
      ) : (
        <List disablePadding>
          {visible.map((entry, i) => {
            const { job, mine } = entry
            const site = sites.get(job.siteId)
            const past = toDate(job.jobEndTime).getTime() < now
            const workerName = job.workerId != null ? workers?.get(job.workerId) : undefined
            return (
              <ListItemButton
                key={`${mine ? 'm' : 'a'}${job.id}`}
                divider={i < visible.length - 1}
                onClick={() => onSelect(entry)}
                sx={{
                  gap: 2,
                  py: 1.5,
                  alignItems: 'flex-start',
                  opacity: past ? 0.6 : 1,
                  borderLeft: 4,
                  borderLeftColor: mine
                    ? 'success.main'
                    : job.workerId == null
                      ? 'primary.main'
                      : 'info.main',
                }}
              >
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600 }}>{job.type}</Typography>
                  <Typography variant="body2">
                    {formatRange(job.jobStartTime, job.jobEndTime)}
                  </Typography>
                  {site && (
                    <Stack
                      direction="row"
                      sx={{ alignItems: 'center', gap: 0.5, color: 'text.secondary' }}
                    >
                      <PlaceOutlined sx={{ fontSize: 16 }} />
                      <Typography variant="body2" noWrap>
                        {site.name} · {site.address}
                      </Typography>
                    </Stack>
                  )}
                  {workerName && (
                    <Stack
                      direction="row"
                      sx={{ alignItems: 'center', gap: 0.5, color: 'text.secondary' }}
                    >
                      <PersonOutlined sx={{ fontSize: 16 }} />
                      <Typography variant="body2" noWrap>
                        {workerName}
                      </Typography>
                    </Stack>
                  )}
                </Box>
                <JobStatusChip job={job} mine={mine} />
              </ListItemButton>
            )
          })}
        </List>
      )}
      {pageCount > 1 && (
        <Stack sx={{ alignItems: 'center', py: 1.5, borderTop: 1, borderColor: 'divider' }}>
          <Pagination
            count={pageCount}
            page={current}
            onChange={(_, p) => setPage(p)}
            color="primary"
            siblingCount={0}
          />
        </Stack>
      )}
    </Paper>
  )
}
