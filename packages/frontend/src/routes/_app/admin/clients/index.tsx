import { Trans, useLingui } from '@lingui/react/macro'
import Alert from '@mui/material/Alert'
import Avatar from '@mui/material/Avatar'
import Chip from '@mui/material/Chip'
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
import { clientsQuery } from '../../../../api/hooks'
import { PageHeader } from '../../../../components/PageHeader'
import { requireRole } from '../../../../lib/guards'

const Link = createLink(MuiLink)

export const Route = createFileRoute('/_app/admin/clients/')({
  beforeLoad: requireRole('ADMIN'),
  component: ClientsPage,
})

const numeric = { fontVariantNumeric: 'tabular-nums' } as const

function ClientsPage() {
  const { t } = useLingui()
  const clients = useQuery(clientsQuery)
  const navigate = useNavigate()

  return (
    <>
      <PageHeader
        title={t`Clients`}
        subtitle={t`Every client with the jobs they have posted with us. Pick a client to see their jobs.`}
      />
      {clients.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {clients.error.message}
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
              <TableCell align="right" sx={{ display: { xs: 'none', sm: 'table-cell' } }}>
                <Trans>Sites</Trans>
              </TableCell>
              <TableCell align="right">
                <Trans>Jobs</Trans>
              </TableCell>
              <TableCell align="right">
                <Trans>Open</Trans>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {clients.isPending &&
              [0, 1, 2].map((i) => (
                <TableRow key={i}>
                  <TableCell colSpan={5}>
                    <Skeleton />
                  </TableCell>
                </TableRow>
              ))}
            {clients.data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={5}>
                  <Typography color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                    <Trans>No clients yet.</Trans>
                  </Typography>
                </TableCell>
              </TableRow>
            )}
            {clients.data?.map((c) => (
              <TableRow
                key={c.id}
                hover
                onClick={() =>
                  navigate({ to: '/admin/clients/$clientId', params: { clientId: String(c.id) } })
                }
                sx={{ cursor: 'pointer', '&:last-child td': { border: 0 } }}
              >
                <TableCell>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    <Avatar sx={{ width: 32, height: 32, fontSize: 15 }}>
                      {c.name.charAt(0).toUpperCase()}
                    </Avatar>
                    <Stack sx={{ minWidth: 0 }}>
                      {/* The row is clickable; the link makes it reachable by keyboard too */}
                      <Link
                        to="/admin/clients/$clientId"
                        params={{ clientId: String(c.id) }}
                        underline="hover"
                        color="inherit"
                        sx={{ fontWeight: 600 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {c.name}
                      </Link>
                      <Typography variant="body2" color="text.secondary" noWrap>
                        @{c.username}
                      </Typography>
                    </Stack>
                  </Stack>
                </TableCell>
                <TableCell sx={{ display: { xs: 'none', md: 'table-cell' } }}>{c.email}</TableCell>
                <TableCell
                  align="right"
                  sx={{ ...numeric, display: { xs: 'none', sm: 'table-cell' } }}
                >
                  {c.sites}
                </TableCell>
                <TableCell align="right" sx={numeric}>
                  {c.totalJobs}
                </TableCell>
                <TableCell align="right" sx={numeric}>
                  {c.openJobs > 0 ? (
                    <Chip size="small" color="primary" label={c.openJobs} />
                  ) : (
                    <Typography variant="body2" color="text.secondary" component="span">
                      0
                    </Typography>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  )
}
