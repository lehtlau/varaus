import { Trans, useLingui } from '@lingui/react/macro'
import PersonRemoveOutlined from '@mui/icons-material/PersonRemoveOutlined'
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined'
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Divider from '@mui/material/Divider'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemAvatar from '@mui/material/ListItemAvatar'
import ListItemText from '@mui/material/ListItemText'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../api/client'
import { availableWorkersQuery, useAssignWorker, useRemoveWorker } from '../api/hooks'
import type { Job, Worker } from '../api/types'
import { JobDetails, JobStatusChip } from './JobDetails'

/**
 * Admin's job dialog: details of the job, who does it, and controls to assign, change or remove
 * the worker. Pass the job from fresh query data so it updates after a change.
 * `site` is undefined while sites load and null if the site isn't known.
 */
export function AdminJobDialog({
  job,
  site,
  workerName,
  onClose,
}: {
  job: Job | null
  site: { name: string; address: string } | null | undefined
  workerName: string | undefined
  onClose: () => void
}) {
  return (
    <Dialog open={job != null} onClose={onClose} fullWidth maxWidth="xs">
      {job && (
        <JobDialogContent
          key={job.id}
          job={job}
          site={site}
          workerName={workerName}
          onClose={onClose}
        />
      )}
    </Dialog>
  )
}

function JobDialogContent({
  job,
  site,
  workerName,
  onClose,
}: {
  job: Job
  site: { name: string; address: string } | null | undefined
  workerName: string | undefined
  onClose: () => void
}) {
  const { t } = useLingui()
  const assign = useAssignWorker()
  const remove = useRemoveWorker()
  // Which panel is open below the details: free workers to pick from, or the removal confirmation
  const [panel, setPanel] = useState<'pick' | 'confirm-remove' | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const isOpen = job.workerId == null
  const currentName = workerName ?? `#${job.workerId}`
  const error = assign.error ?? remove.error

  const onAssign = (worker: Worker) => {
    setDone(null)
    remove.reset()
    assign.mutate(
      { jobId: job.id, workerId: worker.id },
      {
        onSuccess: () => {
          setPanel(null)
          const name = worker.name
          setDone(t`${name} is now doing this job.`)
        },
      },
    )
  }

  const onRemove = () => {
    setDone(null)
    assign.reset()
    remove.mutate(job.id, {
      onSuccess: () => {
        setPanel(null)
        const name = currentName
        setDone(t`${name} was removed from this job.`)
      },
    })
  }

  return (
    <>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{ flex: 1 }}>{job.type}</Box>
        <JobStatusChip job={job} />
      </DialogTitle>
      <DialogContent>
        <Stack sx={{ gap: 2 }}>
          {done && <Alert severity="success">{done}</Alert>}
          {error && (
            <Alert severity="error">
              {error instanceof ApiError && error.status === 409
                ? t`That worker already has a job at this time.`
                : error.message}
            </Alert>
          )}
          <JobDetails job={job} site={site} />
          {!isOpen && (
            <Stack sx={{ gap: 1 }}>
              <Typography variant="body2" color="text.secondary">
                <Trans>Worker</Trans>
              </Typography>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography sx={{ flex: 1, fontWeight: 600 }}>{currentName}</Typography>
                <Button
                  size="small"
                  startIcon={<SwapHorizOutlined />}
                  onClick={() => setPanel(panel === 'pick' ? null : 'pick')}
                >
                  <Trans>Change</Trans>
                </Button>
                <Button
                  size="small"
                  color="error"
                  startIcon={<PersonRemoveOutlined />}
                  onClick={() => setPanel('confirm-remove')}
                >
                  <Trans>Remove</Trans>
                </Button>
              </Stack>
            </Stack>
          )}
          {panel === 'confirm-remove' && (
            <Alert
              severity="warning"
              action={
                <Stack direction="row" sx={{ gap: 0.5 }}>
                  <Button color="inherit" size="small" onClick={() => setPanel(null)}>
                    <Trans>Cancel</Trans>
                  </Button>
                  <Button
                    color="error"
                    size="small"
                    variant="contained"
                    loading={remove.isPending}
                    onClick={onRemove}
                  >
                    <Trans>Remove</Trans>
                  </Button>
                </Stack>
              }
            >
              <Trans>Remove {currentName} from this job? It will be open for anyone to take.</Trans>
            </Alert>
          )}
          {panel === 'pick' && (
            <>
              <Divider />
              <AvailableWorkers
                jobId={job.id}
                assigning={assign.isPending ? assign.variables.workerId : null}
                onAssign={onAssign}
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>
          <Trans>Close</Trans>
        </Button>
        {isOpen && panel !== 'pick' && (
          <Button
            variant="contained"
            startIcon={<PersonSearchOutlined />}
            onClick={() => setPanel('pick')}
          >
            <Trans>Recommend workers</Trans>
          </Button>
        )}
      </DialogActions>
    </>
  )
}

/** Workers who have no taken job overlapping this one, each with a button to assign them. */
function AvailableWorkers({
  jobId,
  assigning,
  onAssign,
}: {
  jobId: number
  /** Id of the worker being assigned right now, if any. */
  assigning: number | null
  onAssign: (worker: Worker) => void
}) {
  const workers = useQuery(availableWorkersQuery(jobId))

  return (
    <Stack sx={{ gap: 1 }}>
      <Typography variant="body2" color="text.secondary">
        <Trans>Available workers</Trans>
      </Typography>
      {workers.isPending ? (
        <>
          <Skeleton height={48} />
          <Skeleton height={48} />
        </>
      ) : workers.isError ? (
        <Alert severity="error">{workers.error.message}</Alert>
      ) : workers.data.length === 0 ? (
        <Typography color="text.secondary">
          <Trans>Every other worker already has a job at this time.</Trans>
        </Typography>
      ) : (
        <List dense disablePadding sx={{ maxHeight: 280, overflowY: 'auto' }}>
          {workers.data.map((w) => (
            <ListItem
              key={w.id}
              disableGutters
              secondaryAction={
                <Button
                  size="small"
                  variant="outlined"
                  loading={assigning === w.id}
                  disabled={assigning != null && assigning !== w.id}
                  onClick={() => onAssign(w)}
                >
                  <Trans>Assign</Trans>
                </Button>
              }
              sx={{ pr: 11 }}
            >
              <ListItemAvatar>
                <Avatar>{w.name.charAt(0).toUpperCase()}</Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={w.name}
                secondary={`@${w.username} · ${w.email}`}
                slotProps={{ secondary: { noWrap: true } }}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Stack>
  )
}
