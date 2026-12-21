import { expect, test } from '@playwright/test';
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
});
