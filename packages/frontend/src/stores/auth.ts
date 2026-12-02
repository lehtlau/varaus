import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Role } from '../lib/roles'

export interface AuthUser {
  userId: number
  username: string
  /** Display name, not unique. */
  name: string
  email: string
  role: Role
}

interface AuthState {
  token: string | null
  user: AuthUser | null
  login: (token: string, user: AuthUser) => void
  logout: () => void
}

/** Logged-in user and JWT, persisted so a page reload keeps the session. */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      login: (token, user) => set({ token, user }),
      logout: () => set({ token: null, user: null }),
    }),
    {
      name: 'varaus-auth'
    },
  ),
)
