import { expect, test } from '../fixtures.js';
import { AppPage, holdStories } from '../app-page.js';

const SKELETON_ROWS = 10;

test('Loading @e2e', async ({ page }) => {
  const release = await holdStories(page);

  await page.goto('/');

  const screen = page.locator('app-loading-screen');
  await expect(screen).toBeVisible();
  await expect(screen.getByText('Loading your news feed')).toBeVisible();
  release();
  await expect(screen).toHaveCount(0);
});

test('The skeleton shows while the load runs @e2e', async ({ page }) => {
  const release = await holdStories(page);
  const app = new AppPage(page);

  await page.goto('/');

  await expect(app.skeletons).toBeVisible();
  await expect(app.skeletons.locator('.row')).toHaveCount(SKELETON_ROWS);
  await expect(page.getByRole('status', { name: 'Loading stories' })).toBeAttached();
  release();
  await expect(app.skeletons).toHaveCount(0);
});
