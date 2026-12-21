import { expect, test } from '@playwright/test';
import { AppPage } from '../app-page.js';
import { watchCsp } from '../csp.js';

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
