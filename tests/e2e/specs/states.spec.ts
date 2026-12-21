import { expect, test } from '../fixtures.js';
import { AppPage, holdStories, STORIES_API } from '../app-page.js';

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

test('The API fails @e2e', async ({ page }) => {
  await page.route(STORIES_API, (route) => route.fulfill({ status: 503 }));
  const app = new AppPage(page);

  await page.goto('/');

  await expect(page.getByText('Stories are not available right now.')).toBeVisible();
  await expect(page.getByText('Try again in a moment.')).toBeVisible();
  await expect(app.retry).toBeVisible();
});

test('Retry sends the call again @e2e', async ({ page }) => {
  let calls = 0;
  await page.route(STORIES_API, (route) => {
    calls++;
    return route.fulfill({ status: 503 });
  });
  const app = new AppPage(page);
  await page.goto('/');
  await expect(app.retry).toBeVisible();
  const before = calls;

  await app.retry.click();

  await expect.poll(() => calls).toBeGreaterThan(before);
});
