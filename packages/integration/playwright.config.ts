import { defineConfig, devices } from '@playwright/test'

const BACKEND_PORT = Number(process.env.BACKEND_PORT ?? 8081)
const FRONTEND_PORT = Number(process.env.FRONTEND_PORT ?? 5174)

export const BACKEND_URL = `http://localhost:${BACKEND_PORT}`
export const FRONTEND_URL = `http://localhost:${FRONTEND_PORT}`


export default defineConfig({
  testDir: './tests',
  // Tests share the seeded worker accounts, so they run one at a time
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60_000,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: FRONTEND_URL,
    locale: 'en-US',
    timezoneId: 'Europe/Helsinki',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      name: 'backend',
      command: './scripts/start-backend.sh',
      env: { BACKEND_PORT: String(BACKEND_PORT) },
      // Tomcat answers before the dev data is seeded, so wait for the seeding log line instead
      wait: { stdout: /Dev profile: seeded/ },
      url: `${BACKEND_URL}/api/jobs`,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
      stdout: process.env.DEBUG_SERVERS ? 'pipe' : 'ignore',
      stderr: 'pipe',
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
    {
      name: 'frontend',
      command: `yarn dev --port ${FRONTEND_PORT} --strictPort`,
      cwd: '../frontend',
      env: { API_URL: BACKEND_URL },
      url: FRONTEND_URL,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
})
