import { Plural, Trans, useLingui } from '@lingui/react/macro'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import List from '@mui/material/List'
import ListItemButton from '@mui/material/ListItemButton'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useEffect, useMemo, useRef, useState } from 'react'
import { formatRange, toDate } from '../lib/date'
import { locateSite } from '../lib/uusimaa'
import { JobStatusChip } from './JobDetails'
import type { JobListEntry } from './JobList'
import { DrivingScene, type MapSite } from './jobMap/drivingScene'

function hasWebGL() {
  try {
    return document.createElement('canvas').getContext('webgl2') != null
  } catch {
    return false
  }
}

const hudSx = {
  position: 'absolute',
  bgcolor: 'rgba(20, 24, 28, 0.72)',
  color: '#fff',
  borderRadius: 2,
  px: 1.5,
  py: 1,
  pointerEvents: 'none',
} as const

/**
 * 3D map of Uusimaa where the user drives a car between job sites. Parking at a site's beacon
 * lists its jobs; clicking one (or pressing Enter) calls `onSelect`. Desktop only: it needs a
 * keyboard. Sites are placed by the town in their address.
 */
export function JobMap({
  entries,
  sites,
  onSelect,
}: {
  entries: JobListEntry[]
  sites: Map<number, { name: string; address: string }>
  onSelect: (entry: JobListEntry) => void
}) {
  const { t } = useLingui()
  const containerRef = useRef<HTMLDivElement>(null)
  const minimapRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<DrivingScene | null>(null)
  const [supported] = useState(hasWebGL)
  const [nearId, setNearId] = useState<number | null>(null)
  const [focused, setFocused] = useState(false)
  // Fixed per mount: only used to put upcoming jobs first
  const [now] = useState(() => Date.now())

  const { mapSites, entriesBySite, unplaced } = useMemo(() => {
    const bySite = new Map<number, JobListEntry[]>()
    for (const entry of entries) {
      bySite.set(entry.job.siteId, [...(bySite.get(entry.job.siteId) ?? []), entry])
    }
    const placed: MapSite[] = []
    let missing = 0
    for (const [siteId, siteEntries] of bySite) {
      const site = sites.get(siteId)
      const point = site && locateSite({ id: siteId, address: site.address })
      if (!site || !point) {
        missing++
        continue
      }
      siteEntries.sort((a, b) => {
        const aPast = toDate(a.job.jobEndTime).getTime() < now
        const bPast = toDate(b.job.jobEndTime).getTime() < now
        if (aPast !== bPast) return aPast ? 1 : -1
        return toDate(a.job.jobStartTime).getTime() - toDate(b.job.jobStartTime).getTime()
      })
      placed.push({
        id: siteId,
        point,
        label: `${site.name} (${siteEntries.length})`,
        open: siteEntries.some(({ job, mine }) => !mine && job.workerId == null),
      })
    }
    return { mapSites: placed, entriesBySite: bySite, unplaced: missing }
  }, [entries, sites, now])

  useEffect(() => {
    if (!supported || !containerRef.current || !minimapRef.current) return
    const scene = new DrivingScene(containerRef.current, minimapRef.current, {
      onNearSite: setNearId,
    })
    sceneRef.current = scene
    containerRef.current.focus({ preventScroll: true })
    return () => {
      scene.dispose()
      sceneRef.current = null
    }
  }, [supported])

  useEffect(() => {
    sceneRef.current?.setSites(mapSites)
  }, [mapSites])

  if (!supported) {
    return (
      <Alert severity="warning">
        <Trans>Your browser can't show the 3D map (WebGL is not available).</Trans>
      </Alert>
    )
  }

  const nearSite = nearId != null ? sites.get(nearId) : undefined
  const nearEntries = nearId != null ? (entriesBySite.get(nearId) ?? []) : []

  return (
    <Paper
      variant="outlined"
      sx={{ position: 'relative', overflow: 'hidden', height: 'min(72vh, 780px)', minHeight: 460 }}
    >
      <Box
        ref={containerRef}
        tabIndex={0}
        aria-label={t`Job map. Drive with the arrow keys.`}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onMouseDown={() => containerRef.current?.focus({ preventScroll: true })}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && nearEntries.length > 0) onSelect(nearEntries[0])
        }}
        sx={{
          position: 'absolute',
          inset: 0,
          outline: 'none',
          cursor: 'pointer',
        }}
      />

      <Stack sx={{ ...hudSx, top: 12, left: 12, gap: 0.5 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#f57c00' }} />
          <Typography variant="caption">
            <Trans>Site with open jobs</Trans>
          </Typography>
        </Stack>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
          <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#2e7d32' }} />
          <Typography variant="caption">
            <Trans>Only your jobs</Trans>
          </Typography>
        </Stack>
        {unplaced > 0 && (
          <Typography variant="caption" sx={{ color: '#ffcc80' }}>
            <Plural
              value={unplaced}
              one="# site couldn't be placed on the map"
              other="# sites couldn't be placed on the map"
            />
          </Typography>
        )}
      </Stack>

      <Box
        sx={{
          position: 'absolute',
          right: 12,
          bottom: 12,
          width: 220,
          borderRadius: 2,
          overflow: 'hidden',
          border: '2px solid rgba(255,255,255,0.85)',
          boxShadow: 3,
        }}
      >
        <canvas ref={minimapRef} style={{ width: '100%', display: 'block' }} />
      </Box>

      {!focused && (
        <Box
          sx={{
            ...hudSx,
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            px: 2.5,
            py: 1.5,
          }}
        >
          <Typography>
            <Trans>Click the map to start driving</Trans>
          </Typography>
        </Box>
      )}

      {entries.length === 0 && (
        <Box sx={{ ...hudSx, top: 12, left: '50%', transform: 'translateX(-50%)' }}>
          <Typography variant="body2">
            <Trans>No jobs match the filters.</Trans>
          </Typography>
        </Box>
      )}

      {nearSite && nearEntries.length > 0 && (
        <Paper
          elevation={8}
          sx={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 340,
            maxHeight: 'calc(100% - 180px)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <Box sx={{ px: 2, pt: 1.5, pb: 1, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              {nearSite.name}
            </Typography>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
              <PlaceOutlined sx={{ fontSize: 16 }} />
              <Typography variant="body2" noWrap>
                {nearSite.address}
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              <Trans>Press Enter to open the first job</Trans>
            </Typography>
          </Box>
          <List disablePadding sx={{ overflowY: 'auto' }}>
            {nearEntries.map((entry, i) => {
              const { job, mine } = entry
              const past = toDate(job.jobEndTime).getTime() < now
              return (
                <ListItemButton
                  key={`${mine ? 'm' : 'a'}${job.id}`}
                  divider={i < nearEntries.length - 1}
                  onClick={() => onSelect(entry)}
                  sx={{
                    gap: 1.5,
                    alignItems: 'flex-start',
                    opacity: past ? 0.6 : 1,
                    borderLeft: 4,
                    borderLeftColor: mine ? 'success.main' : 'primary.main',
                  }}
                >
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 600 }}>{job.type}</Typography>
                    <Typography variant="body2">
                      {formatRange(job.jobStartTime, job.jobEndTime)}
                    </Typography>
                  </Box>
                  <JobStatusChip job={job} mine={mine} />
                </ListItemButton>
              )
            })}
          </List>
        </Paper>
      )}
    </Paper>
  )
}
