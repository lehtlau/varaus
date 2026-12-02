import { Trans, useLingui } from '@lingui/react/macro'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { Job } from '../api/types'
import { formatRange } from '../lib/date'

export function JobStatusChip({ job, mine }: { job: Job; mine?: boolean }) {
  const { t } = useLingui()
  if (mine) return <Chip size="small" color="success" label={t`Yours`} />
  return job.workerId == null ? (
    <Chip size="small" color="primary" label={t`Open`} />
  ) : (
    <Chip size="small" variant="outlined" label={t`Taken`} />
  )
}

/**
 * Time and site of a job. `site` is undefined while it loads and null if it couldn't be loaded.
 */
export function JobDetails({
  job,
  site,
}: {
  job: Job
  site: { name: string; address: string } | null | undefined
}) {
  return (
    <Stack sx={{ gap: 1 }}>
      <Typography variant="body2" color="text.secondary">
        <Trans>When</Trans>
      </Typography>
      <Typography>{formatRange(job.jobStartTime, job.jobEndTime)}</Typography>
      <Typography variant="body2" color="text.secondary">
        <Trans>Site</Trans>
      </Typography>
      {site === undefined ? (
        <>
          <Skeleton width="50%" />
          <Skeleton width="80%" />
        </>
      ) : site === null ? (
        <Typography color="error">
          <Trans>Could not load the site details.</Trans>
        </Typography>
      ) : (
        <Stack sx={{ gap: 0.25 }}>
          <Typography sx={{ fontWeight: 600 }}>{site.name}</Typography>
          <Stack direction="row" sx={{ alignItems: 'flex-start', gap: 0.5 }}>
            <PlaceOutlined fontSize="small" color="action" sx={{ mt: '2px' }} />
            <Stack>
              <Typography>{site.address}</Typography>
              <Link
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(site.address)}`}
                target="_blank"
                rel="noopener noreferrer"
                variant="body2"
              >
                <Trans>Open in maps</Trans>
              </Link>
            </Stack>
          </Stack>
        </Stack>
      )}
    </Stack>
  )
}
