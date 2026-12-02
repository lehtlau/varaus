import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import { roleFromAuthorities } from '../lib/roles'
import { useAuthStore } from '../stores/auth'
import { api } from './client'
import type {
  ClientSummary,
  Job,
  LoginResponse,
  NewJob,
  NewSite,
  NewUser,
  Site,
  SiteInfo,
  Worker,
  WorkerSummary,
} from './types'

export const sitesQuery = queryOptions({
  queryKey: ['sites'],
  queryFn: () => api<Site[]>('/sites'),
})

export const siteJobsQuery = (siteId: number) =>
  queryOptions({
    queryKey: ['sites', siteId, 'jobs'],
    queryFn: () => api<Job[]>(`/sites/${siteId}/jobs`),
  })

export const availableJobsQuery = queryOptions({
  queryKey: ['jobs', 'available'],
  queryFn: () => api<Job[]>('/jobs'),
})

export const myJobsQuery = queryOptions({
  queryKey: ['jobs', 'mine'],
  queryFn: () => api<Job[]>('/jobs/mine'),
})

export const jobSitesQuery = queryOptions({
  queryKey: ['jobs', 'sites'],
  queryFn: () => api<SiteInfo[]>('/jobs/sites'),
})

export const jobSiteQuery = (jobId: number) =>
  queryOptions({
    queryKey: ['jobs', jobId, 'site'],
    queryFn: () => api<SiteInfo>(`/jobs/${jobId}/site`),
    staleTime: 5 * 60_000,
  })

export const adminJobsQuery = queryOptions({
  queryKey: ['admin', 'jobs'],
  queryFn: () => api<Job[]>('/admin/jobs'),
})

export const adminSitesQuery = queryOptions({
  queryKey: ['admin', 'sites'],
  queryFn: () => api<Site[]>('/admin/sites'),
})

export const clientsQuery = queryOptions({
  queryKey: ['admin', 'clients'],
  queryFn: () => api<ClientSummary[]>('/admin/clients'),
})

export const workersQuery = queryOptions({
  queryKey: ['admin', 'workers'],
  queryFn: () => api<WorkerSummary[]>('/admin/workers'),
})

/** Workers with no taken job overlapping the given open job. */
export const availableWorkersQuery = (jobId: number) =>
  queryOptions({
    queryKey: ['admin', 'jobs', jobId, 'available-workers'],
    queryFn: () => api<Worker[]>(`/admin/jobs/${jobId}/available-workers`),
    // Always ask again when reopened: other jobs may have been taken meanwhile
    staleTime: 0,
  })

export function useLogin() {
  const login = useAuthStore((s) => s.login)
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (credentials: { username: string; password: string }) =>
      api<LoginResponse>('/login', { method: 'POST', body: credentials }),
    onSuccess: ({ token, user }) => {
      // Never show a previous user's cached data
      queryClient.clear()
      login(token, {
        userId: user.userId,
        username: user.username,
        name: user.name,
        email: user.email,
        role: roleFromAuthorities(user.roles),
      })
    },
  })
}

export function useCreateUser() {
  return useMutation({
    mutationFn: (user: NewUser) =>
      api<{ message: string }>('/auth/reg', { method: 'POST', body: user }),
  })
}

export function useCreateSite() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (site: NewSite) => api<Site>('/sites', { method: 'POST', body: site }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['sites'] }),
  })
}

export function useCreateJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ siteId, job }: { siteId: number; job: NewJob }) =>
      api<Job>(`/sites/${siteId}/jobs`, { method: 'POST', body: job }),
    onSuccess: (_job, { siteId }) =>
      queryClient.invalidateQueries({ queryKey: ['sites', siteId, 'jobs'] }),
  })
}

/** Admin: put a worker on a job, replacing the current one if it's taken. */
export function useAssignWorker() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ jobId, workerId }: { jobId: number; workerId: number }) =>
      api<Job>(`/admin/jobs/${jobId}/worker`, { method: 'PUT', body: { workerId } }),
    // Refresh on failure too: a 409 means the worker's schedule changed since the list loaded
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })
}

/** Admin: take the worker off a job so it's open again. */
export function useRemoveWorker() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (jobId: number) => api<Job>(`/admin/jobs/${jobId}/worker`, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  })
}

export function useTakeJob() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (jobId: number) => api<Job>(`/jobs/${jobId}/take`, { method: 'POST' }),
    // Refresh on failure too: a 409 means someone else took it and the calendar is stale
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['jobs'] }),
  })
}
