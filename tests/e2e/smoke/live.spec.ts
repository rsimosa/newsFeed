import { expect, test } from '@playwright/test';
import { AppPage } from '../app-page.js';
import { watchCsp } from '../csp.js';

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

test.describe('live site', { tag: '@smoke' }, () => {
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
