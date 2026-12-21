import { expect, test } from '../fixtures.js';
import { holdStories } from '../app-page.js';

test('Loading @e2e', async ({ page }) => {
  const release = await holdStories(page);

  await page.goto('/');

  const screen = page.locator('app-loading-screen');
  await expect(screen).toBeVisible();
  await expect(screen.getByText('Loading your news feed')).toBeVisible();
  release();
  await expect(screen).toHaveCount(0);
});
