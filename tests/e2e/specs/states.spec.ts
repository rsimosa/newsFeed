import { expect, test } from '../fixtures.js';
import { AppPage, holdStories, PAGE_SIZE, STORIES_API } from '../app-page.js';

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

test('An empty Trending list offers Turn off Trending @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open('/?feed=job&trending=true');
  await expect(app.rows).toHaveCount(0);
  await expect(page.getByText('No trending stories in this feed.')).toBeVisible();

  await page.getByRole('button', { name: 'Turn off Trending' }).click();

  await expect(page).not.toHaveURL(/trending/);
  await expect(app.rows.first()).toBeVisible();
});

test('Retry after an error @e2e', async ({ page }) => {
  let failing = true;
  await page.route(STORIES_API, (route) => {
    if (failing) {
      return route.fulfill({ status: 503 });
    }
    return route.continue();
  });
  const app = new AppPage(page);
  await page.goto('/');
  await expect(app.retry).toBeVisible();

  failing = false;
  await app.retry.click();

  await expect(app.rows).toHaveCount(PAGE_SIZE);
  await expect(app.retry).toHaveCount(0);
});
