import { Trans, useLingui } from '@lingui/react/macro'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import MuiLink from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Skeleton from '@mui/material/Skeleton'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { useQuery } from '@tanstack/react-query'
import { createFileRoute, createLink, useNavigate } from '@tanstack/react-router'
import { workersQuery } from '../../../../api/hooks'
import { PageHeader } from '../../../../components/PageHeader'
import { requireRole } from '../../../../lib/guards'
import { useFormatHours } from '../../../../lib/hours'

const Link = createLink(MuiLink)

export const Route = createFileRoute('/_app/admin/workers/')({
  beforeLoad: requireRole('ADMIN'),
  component: WorkersPage,
})

function WorkersPage() {
  const { t } = useLingui()
  const workers = useQuery(workersQuery)
  const navigate = useNavigate()
  const hours = useFormatHours()

  return (
    <>
      <PageHeader
        title={t`Workers`}
        subtitle={t`Hours from taken jobs in the previous calendar week (Mon–Sun) and month. Pick a worker to see their calendar.`}
      />
      {workers.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {workers.error.message}
        </Alert>
      )}
      <TableContainer component={Paper} variant="outlined">
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>
                <Trans>Name</Trans>
              </TableCell>
              <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>
                <Trans>Email</Trans>
              </TableCell>
              <TableCell align="right">
                <Trans>Last week</Trans>
              </TableCell>
              <TableCell align="right">
                <Trans>Last month</Trans>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {workers.isPending &&
              [0, 1, 2].map((i) => (
                <TableRow key={i}>
                  <TableCell colSpan={4}>
                    <Skeleton />
                  </TableCell>
                </TableRow>
              ))}
            {workers.data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={4}>
                  <Typography color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                    <Trans>No workers yet.</Trans>
                  </Typography>
                </TableCell>
              </TableRow>
            )}
            {workers.data?.map((w) => (
              <TableRow
                key={w.id}
                hover
                onClick={() =>
                  navigate({ to: '/admin/workers/$workerId', params: { workerId: String(w.id) } })
                }
                sx={{ cursor: 'pointer', '&:last-child td': { border: 0 } }}
              >
                <TableCell>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    <Avatar sx={{ width: 32, height: 32, fontSize: 15 }}>
                      {w.name.charAt(0).toUpperCase()}
                    </Avatar>
                    <Stack sx={{ minWidth: 0 }}>
                      {/* The row is clickable; the link makes it reachable by keyboard too */}
                      <Link
                        to="/admin/workers/$workerId"
                        params={{ workerId: String(w.id) }}
                        underline="hover"
                        color="inherit"
                        sx={{ fontWeight: 600 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {w.name}
                      </Link>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        @{w.username}
                      </Typography>
                    </Stack>
                  </Stack>
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{w.email}</TableCell>
                <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {hours(w.hoursLastWeek)}
                </TableCell>
                <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                  {hours(w.hoursLastMonth)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  )
}
