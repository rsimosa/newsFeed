import { defineConfig, devices } from '@playwright/test';
import { resolve } from 'node:path';

/** The port of the fake Hacker News server. Set FAKE_HN_PORT to change it. */
const fakePort = Number(process.env.FAKE_HN_PORT ?? 4310);

/** The port of the API that serves the built web app. Set E2E_API_PORT to change it. */
const apiPort = Number(process.env.E2E_API_PORT ?? 4311);

const webRoot = resolve(import.meta.dirname, '../../src/web/dist/web/browser');

/** The URL of a deployed site. When set, the config defines only the smoke project. */
const smokeUrl = process.env.E2E_BASE_URL;

const smokeConfig = defineConfig({
  testDir: './smoke',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list']],
  use: {
    baseURL: smokeUrl,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'smoke', grep: /@smoke/, use: { ...devices['Desktop Chrome'] } }],
});

const localConfig = defineConfig({
  testDir: './specs',
  globalSetup: './global-setup.ts',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  forbidOnly: Boolean(process.env.CI),
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${apiPort}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node ../fake-hn/server.mjs',
      url: `http://127.0.0.1:${fakePort}/v0/topstories.json`,
      env: { ...process.env, FAKE_HN_PORT: String(fakePort) } as Record<string, string>,
      reuseExistingServer: false,
      stdout: 'pipe',
      stderr: 'pipe',
    },
    {
      command: 'dotnet run --project ../../src/backend/Api --no-launch-profile',
      url: `http://127.0.0.1:${apiPort}/health`,
      timeout: 240_000,
      env: {
        ...process.env,
        ASPNETCORE_URLS: `http://127.0.0.1:${apiPort}`,
        ASPNETCORE_ENVIRONMENT: 'Production',
        ASPNETCORE_WEBROOT: webRoot,
        HackerNews__BaseUrl: `http://127.0.0.1:${fakePort}/v0/`,
        Logging__LogLevel__Default: 'Warning',
        RateLimit__PermitPerMinute: '100000',
        RateLimit__StaticPermitPerMinute: '100000',
      } as Record<string, string>,
      reuseExistingServer: false,
      stdout: 'pipe',
      stderr: 'pipe',
    },
  ],
});

export default smokeUrl ? smokeConfig : localConfig;
