import {
  expect,
  request as playwrightRequest,
  type APIRequestContext,
  type Page,
} from '@playwright/test'
import { BACKEND_URL } from '../playwright.config.ts'

/** Seeded by DevDataInitializer in the backend's dev profile. */
export const WORKERS = [
  { username: 'matti', password: 'user123' },
  { username: 'liisa', password: 'user123' },
] as const

export const CLIENT = { username: 'kiinteistohuolto', password: 'client123' } as const

export interface Account {
  username: string
  password: string
}

export interface Job {
  id: number
  type: string
  workerId: number | null
  siteId: number
}

/** Timestamps arrive as ISO strings or epoch millis depending on Jackson config. */
interface JobTimes {
  jobStartTime: string | number
  jobEndTime: string | number
}

export interface Session {
  token: string
  userId: number
  api: APIRequestContext
}

/** Logs in against the backend directly and returns an API context that sends the JWT. */
export async function apiLogin(account: Account): Promise<Session> {
  const anon = await playwrightRequest.newContext({ baseURL: BACKEND_URL })
  const res = await anon.post('/api/login', { data: account })
  expect(res.status(), `login as ${account.username}`).toBe(200)
  const body = (await res.json()) as { token: string; user: { userId: number } }
  await anon.dispose()
  const api = await playwrightRequest.newContext({
    baseURL: BACKEND_URL,
    extraHTTPHeaders: { Authorization: `Bearer ${body.token}` },
  })
  return { token: body.token, userId: body.user.userId, api }
}

const HOUR = 3_600_000
let created = 0

/**
 * Creates an open job as the seeded client, at a time when none of `workers` is busy, so the
 * race alone decides who gets it. The job starts a year from now (past the seeded schedules) or
 * after the last job any of them already has, whichever is later. That keeps it free even on a
 * reused backend where earlier runs have given them jobs. The type is unique, which makes the job
 * easy to find in the UI.
 */
export async function createOpenJob(
  client: Session,
  workers: Session[],
  label: string,
): Promise<Job> {
  const sites = await client.api.get('/api/sites')
  expect(sites.status()).toBe(200)
  const [site] = (await sites.json()) as { id: number }[]
  expect(site, 'the seeded client has a site').toBeDefined()

  const busyUntil = await Promise.all(
    workers.map(async (w) => {
      const mine = (await (await w.api.get('/api/jobs/mine')).json()) as JobTimes[]
      return Math.max(0, ...mine.map((j) => new Date(j.jobEndTime).getTime()))
    }),
  )
  const earliest = Math.max(Date.now() + 365 * 24 * HOUR, ...busyUntil)
  const start = new Date(Math.ceil(earliest / HOUR) * HOUR + HOUR)
  const end = new Date(start.getTime() + HOUR)

  created += 1
  const res = await client.api.post(`/api/sites/${site.id}/jobs`, {
    data: {
      type: `${label} ${Date.now().toString(36)}-${created}`,
      jobStartTime: start.toISOString(),
      jobEndTime: end.toISOString(),
    },
  })
  expect(res.status(), await res.text()).toBe(201)
  return (await res.json()) as Job
}

/** Signs in through the login page. */
export async function uiLogin(page: Page, account: Account) {
  await page.goto('/login')
  await page.getByLabel('Username').fill(account.username)
  await page.getByLabel('Password').fill(account.password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL('**/dashboard')
}

/** Opens the worker's job list, filters it to the job's type and opens the job's dialog. */
export async function openJobDialog(page: Page, job: Job) {
  await page.goto('/jobs?view=list')
  await page.getByRole('button', { name: 'Filters' }).click()
  await page.getByRole('checkbox', { name: job.type }).check()
  await page.getByRole('button', { name: 'Apply' }).click()
  await page.getByRole('button', { name: job.type }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(job.type)
  await expect(dialog.getByRole('button', { name: 'Take job' })).toBeEnabled()
  return dialog
}

/**
 * Resolves for every caller once `parties` callers have arrived. Used to hold requests back until
 * all of them are in flight, so they reach the backend together.
 */
export function barrier(parties: number) {
  let arrived = 0
  let release!: () => void
  const open = new Promise<void>((resolve) => (release = resolve))
  return () => {
    arrived += 1
    if (arrived === parties) release()
    return open
  }
}
