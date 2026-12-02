import { Trans, useLingui } from '@lingui/react/macro'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { createFileRoute } from '@tanstack/react-router'
import { useState, type FormEvent } from 'react'
import { useCreateUser } from '../../../api/hooks'
import type { NewUser } from '../../../api/types'
import { PageHeader } from '../../../components/PageHeader'
import { requireRole } from '../../../lib/guards'
import { ROLE_LABEL, type Role } from '../../../lib/roles'

export const Route = createFileRoute('/_app/admin/users')({
  beforeLoad: requireRole('ADMIN'),
  component: CreateUserPage,
})

const EMPTY: NewUser = { username: '', name: '', email: '', password: '', role: 'USER' }

function CreateUserPage() {
  const createUser = useCreateUser()
  const { t, i18n } = useLingui()
  const [form, setForm] = useState<NewUser>(EMPTY)
  const [created, setCreated] = useState<string | null>(null)

  const set = (key: keyof NewUser) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }))

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    setCreated(null)
    createUser.mutate(form, {
      onSuccess: () => {
        const roleName = i18n._(ROLE_LABEL[form.role])
        const userName = form.username
        setCreated(t`${roleName} "${userName}" created.`)
        setForm(EMPTY)
      },
    })
  }

  return (
    <>
      <PageHeader
        title={t`Create user`}
        subtitle={t`Workers take jobs, clients post sites and jobs, admins manage users.`}
      />
      <Card sx={{ maxWidth: 560, mx: 'auto' }}>
        <CardContent>
          <Stack component="form" onSubmit={onSubmit} sx={{ gap: 2 }}>
            {created && <Alert severity="success">{created}</Alert>}
            {createUser.isError && <Alert severity="error">{createUser.error.message}</Alert>}
            <TextField
              label={t`Username`}
              required
              value={form.username}
              onChange={set('username')}
              helperText={t`Used to sign in, must be unique`}
              slotProps={{ htmlInput: { minLength: 3, maxLength: 64 } }}
            />
            <TextField
              label={t`Name`}
              required
              value={form.name}
              onChange={set('name')}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
            <TextField
              label={t`Email`}
              type="email"
              required
              value={form.email}
              onChange={set('email')}
            />
            <TextField
              label={t`Password`}
              type="password"
              autoComplete="new-password"
              required
              value={form.password}
              onChange={set('password')}
              helperText={t`At least 6 characters`}
              slotProps={{ htmlInput: { minLength: 6, maxLength: 64 } }}
            />
            <TextField select label={t`Role`} value={form.role} onChange={set('role')}>
              {(['USER', 'CLIENT', 'ADMIN'] as Role[]).map((r) => (
                <MenuItem key={r} value={r}>
                  {i18n._(ROLE_LABEL[r])}
                </MenuItem>
              ))}
            </TextField>
            <Button
              type="submit"
              variant="contained"
              loading={createUser.isPending}
              sx={{ alignSelf: 'flex-start' }}
            >
              <Trans>Create user</Trans>
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </>
  )
}
