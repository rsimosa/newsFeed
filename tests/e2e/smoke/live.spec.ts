import { AppPage } from '../app-page.js';
import { watchCsp } from '../csp.js';
import { expect, test } from './fixtures.js';

/** The wait for a cold site, in milliseconds. */
const COLD_START_MS = 90_000;

/** The pauses between polls, in milliseconds. The last value repeats. */
const BACKOFF_MS = [500, 1_000, 2_000, 4_000, 8_000];

const MIN_WORD_LENGTH = 4;

async function titles(app: AppPage): Promise<string> {
  return (await app.rows.allInnerTexts()).join('\n');
}

function pickWord(text: string): string {
  const words = text.match(/[\p{L}\p{N}]+/gu) ?? [];
  return words
    .filter((word) => word.length >= MIN_WORD_LENGTH)
    .reduce((best, word) => (word.length > best.length ? word : best), '');
}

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
    const app = new AppPage(page);
    await expect
      .poll(
        async () => {
          await page.goto('/');
          return app.rows.count();
        },
        { timeout: COLD_START_MS, intervals: BACKOFF_MS, message: 'the page lists stories' },
      )
      .toBeGreaterThan(0);
  });

  test('answers the health check', async ({ request }) => {
    const response = await request.get('/health');
    expect(response.status()).toBe(200);
  });

  test('loads the web app', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('app-root')).toBeVisible();
  });

  test('loads the web app without a policy violation', async ({ page }) => {
    const violations = await watchCsp(page);
    await page.goto('/');
    await expect(page.locator('app-root')).toBeVisible();
    expect(violations, 'Content Security Policy violations').toEqual([]);
  });

  test('lists at least one story', async ({ page }) => {
    const app = new AppPage(page);
    await app.open();
    await expect(app.rows.first()).toBeVisible();
    expect(await app.rows.count()).toBeGreaterThan(0);
  });

  test('a search changes the list', async ({ page }) => {
    const app = new AppPage(page);
    await page.goto('/');
    await expect(app.rows.first()).toBeVisible();
    const before = await titles(app);
    const word = pickWord(await app.rows.first().innerText());
    expect(word, 'a word of the first story').not.toBe('');
    await app.search.fill(word);
    await expect.poll(() => titles(app), { message: `the list for "${word}"` }).not.toBe(before);
    expect(await app.rows.count()).toBeGreaterThan(0);
  });

  test('the next button shows other stories', async ({ page }) => {
    const app = new AppPage(page);
    await page.goto('/');
    await expect(app.rows.first()).toBeVisible();
    const first = await app.rows.first().innerText();
    await app.next.click();
    await expect.poll(() => app.rows.first().innerText()).not.toBe(first);
  });

  test('has no accessibility violation', async ({ page }) => {
    const app = new AppPage(page);
    await app.open();
    await expect(app.rows.first()).toBeVisible();
    await app.expectNoAxeViolations();
  });
});
