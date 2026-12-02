import { redirect } from '@tanstack/react-router'
import { useAuthStore } from '../stores/auth'
import type { Role } from './roles'

/** `beforeLoad` guard: only lets users with the given role into a route. */
export function requireRole(role: Role) {
  return () => {
    if (useAuthStore.getState().user?.role !== role) {
      throw redirect({ to: '/dashboard' })
    }
  }
}
