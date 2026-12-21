import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './smoke',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'smoke', grep: /@smoke/, use: { ...devices['Desktop Chrome'] } }],
});
