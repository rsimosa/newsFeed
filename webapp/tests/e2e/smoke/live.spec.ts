import { expect, test } from './fixtures.js';

/** The wait for a cold site, in milliseconds. */
const COLD_START_MS = 90_000;

/** The pauses between polls, in milliseconds. The last value repeats. */
const BACKOFF_MS = [500, 1_000, 2_000, 4_000, 8_000];

// The live site asks for the human check, which a test cannot pass. These tests need no session.
// The fixture fails any test that causes a Content Security Policy violation.
test.describe.configure({ mode: 'serial' });

test.describe('live site', { tag: '@smoke' }, () => {
  test('answers after a cold start', async ({ page, request }) => {
    test.setTimeout(COLD_START_MS + 30_000);
    await expect
      .poll(async () => (await request.get('/health', { failOnStatusCode: false })).status(), {
        timeout: COLD_START_MS,
        intervals: BACKOFF_MS,
        message: 'GET /health',
      })
      .toBe(200);
    await page.goto('/');
    await expect(page.locator('app-root')).toBeVisible();
  });

  test('answers the health check', async ({ request }) => {
    const response = await request.get('/health');
    expect(response.status()).toBe(200);
  });

  test('loads the web app', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('app-root')).toBeVisible();
  });
});
