import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '../stores/auth'

export const Route = createFileRoute('/')({
  beforeLoad: () => {
    throw redirect({ to: useAuthStore.getState().token ? '/dashboard' : '/login' })
  },
})
