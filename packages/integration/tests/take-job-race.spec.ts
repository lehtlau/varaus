import { expect, test } from '@playwright/test'
import {
  apiLogin,
  barrier,
  CLIENT,
  createOpenJob,
  openJobDialog,
  uiLogin,
  WORKERS,
  type Job,
  type Session,
} from '../helpers/support.ts'

let client: Session
let workers: Session[]

test.beforeAll(async () => {
  client = await apiLogin(CLIENT)
  workers = await Promise.all(WORKERS.map(apiLogin))
})

test.afterAll(async () => {
  await Promise.all([client, ...workers].map((s) => s?.api.dispose()))
})

test('two workers press "Take job" at the same time: exactly one gets it', async ({ browser }) => {
  const job = await createOpenJob(client, workers, 'Race UI')

  // One browser context per worker: separate storage, so separate logins
  const contexts = await Promise.all(WORKERS.map(() => browser.newContext()))
  try {
    const pages = await Promise.all(contexts.map((c) => c.newPage()))
    await Promise.all(
      pages.map(async (page, i) => {
        await uiLogin(page, WORKERS[i])
        await openJobDialog(page, job)
      }),
    )

    // Hold each take request in the browser until both have been sent, then let them go together
    const bothSent = barrier(pages.length)
    for (const page of pages) {
      await page.route(`**/api/jobs/${job.id}/take`, async (route) => {
        await bothSent()
        await route.continue()
      })
    }

    const responses = await Promise.all(
      pages.map(async (page) => {
        const response = page.waitForResponse(
          (r) => r.url().endsWith(`/api/jobs/${job.id}/take`) && r.request().method() === 'POST',
        )
        await page.getByRole('dialog').getByRole('button', { name: 'Take job' }).click()
        return (await response).status()
      }),
    )

    // One request wins, the other is told the job is gone
    expect([...responses].sort()).toEqual([200, 409])
    const winner = responses.indexOf(200)
    const loser = responses.indexOf(409)

    await expect(pages[winner].getByText(`You took "${job.type}".`)).toBeVisible()
    await expect(pages[loser].getByRole('dialog')).toContainText(
      'Someone else already took this job.',
    )
    await expect(
      pages[loser].getByRole('dialog').getByRole('button', { name: 'Take job' }),
    ).toBeDisabled()

    // The backend agrees: the job belongs to the winner only and is no longer open
    await expectTakenBy(job, workers[winner], workers[loser])
  } finally {
    await Promise.all(contexts.map((c) => c.close()))
  }
})

test('concurrent take requests never assign a job twice', async () => {
  const rounds = 15
  for (let round = 0; round < rounds; round++) {
    const job = await createOpenJob(client, workers, 'Race API')

    const statuses = await Promise.all(
      workers.map(async (w) => (await w.api.post(`/api/jobs/${job.id}/take`)).status()),
    )

    expect([...statuses].sort(), `round ${round}, job ${job.id}`).toEqual([200, 409])
    const winner = statuses.indexOf(200)
    await expectTakenBy(job, workers[winner], workers[1 - winner])
  }
})

async function expectTakenBy(job: Job, winner: Session, loser: Session) {
  const ids = async (s: Session, path: string) =>
    ((await (await s.api.get(path)).json()) as Job[]).map((j) => j.id)

  expect(await ids(winner, '/api/jobs/mine')).toContain(job.id)
  expect(await ids(loser, '/api/jobs/mine')).not.toContain(job.id)
  expect(await ids(loser, '/api/jobs')).not.toContain(job.id)
}
