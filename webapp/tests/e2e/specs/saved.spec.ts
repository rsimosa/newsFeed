import { expect, test } from '../fixtures.js';
import { AppPage, PAGE_SIZE, SAVED_KEY } from '../app-page.js';

// The toast stays 5 s (TOAST_DURATION_MS in the app). The tests move a fake clock, so they do not wait.
const TOAST_MS = 5000;

async function savedIds(page: import('@playwright/test').Page): Promise<string[]> {
  const raw = await page.evaluate((key) => localStorage.getItem(key), SAVED_KEY);
  return (JSON.parse(raw ?? '[]') as { id: string }[]).map((story) => story.id);
}

async function openList(app: AppPage): Promise<void> {
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);
}

test('The reader saves a story @e2e', async ({ page, fakeHn }) => {
  const [first] = await fakeHn.stories();
  const app = new AppPage(page);
  await openList(app);
  await expect(app.bookmark(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(app.bookmark(0)).toHaveAccessibleName('Save link');

  await app.bookmark(0).click();

  await expect(app.bookmark(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(app.bookmark(0)).toHaveAccessibleName('Remove bookmark');
  await expect(app.savedChip.locator('.segmented-count')).toHaveText('1');
  expect(await savedIds(page)).toEqual([`${first.id}`]);
});

test('A saved story stays after a reload @e2e', async ({ page, fakeHn }) => {
  const [first] = await fakeHn.stories();
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(0).click();

  await page.reload();

  await expect(app.rows).toHaveCount(PAGE_SIZE);
  await expect(app.bookmark(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(app.savedChip.locator('.segmented-count')).toHaveText('1');
  await app.savedChip.click();
  await expect(app.rows).toHaveCount(1);
  await expect(app.rows.first()).toContainText(first.title);
});

test('The Saved view shows the saved stories @e2e', async ({ page, fakeHn }) => {
  const stories = await fakeHn.stories();
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(1).click();
  await app.bookmark(0).click();
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/stories')) {
      requests.push(request.url());
    }
  });

  await app.savedChip.click();

  await expect(app.savedChip).toHaveAttribute('aria-checked', 'true');
  await expect(app.chips).toBeVisible();
  await expect(app.rows).toHaveCount(2);
  await expect(app.rows.nth(0).locator('a.title')).toContainText(stories[0].title);
  await expect(app.rows.nth(1).locator('a.title')).toContainText(stories[1].title);
  await expect(app.caption).toHaveText('Showing 1-2 of 2 stories');
  expect(requests).toEqual([]);
});

test('A feed chip leaves the Saved list @e2e', async ({ page, fakeHn }) => {
  const stories = await fakeHn.stories();
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(0).click();
  await app.savedChip.click();
  await expect(app.savedChip).toHaveAttribute('aria-checked', 'true');
  await expect(app.chip('All stories')).toHaveAttribute('aria-checked', 'false');
  await expect(app.rows).toHaveCount(1);

  await app.chip('Jobs').click();

  await expect(app.savedChip).toHaveAttribute('aria-checked', 'false');
  await expect(app.chip('Jobs')).toHaveAttribute('aria-checked', 'true');
  await app.chip('All stories').click();
  await expect(app.rows).toHaveCount(PAGE_SIZE);
  await expect(app.rows.first().locator('a.title')).toContainText(stories[0].title);
});

test('The reader removes a saved story @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(0).click();
  await app.savedChip.click();
  await expect(app.rows).toHaveCount(1);

  await app.bookmark(0).click();

  await expect(page.getByText('Nothing saved yet. Use the bookmark on a story.')).toBeVisible();
  await expect(app.savedChip.locator('.segmented-count')).toHaveText('0');
  expect(await savedIds(page)).toEqual([]);
});

test('The Saved view searches and sorts @e2e', async ({ page, fakeHn }) => {
  const stories = await fakeHn.stories();
  const lowest = stories.slice(0, 5).reduce((a, b) => (a.score <= b.score ? a : b));
  const highest = stories.slice(0, 5).reduce((a, b) => (a.score >= b.score ? a : b));
  const app = new AppPage(page);
  await openList(app);
  for (let index = 0; index < 5; index++) {
    await app.bookmark(index).click();
  }
  await app.savedChip.click();
  await expect(app.rows).toHaveCount(5);

  await app.chooseSort('Most points');

  await expect(app.rows.first()).toContainText(highest.title);
  await expect(app.rows.last()).toContainText(lowest.title);
  await app.search.fill(stories[2].title);
  await expect(app.rows.first()).toContainText(stories[2].title);
  await app.search.fill('xyz');
  await expect(page.getByText('No stories match "xyz"')).toBeVisible();
});

test('A reader removes a saved story and gets a message @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(0).click();
  await app.bookmark(1).click();
  await app.savedChip.click();
  await expect(app.rows).toHaveCount(2);

  await app.bookmark(0).click();

  const toast = page.locator('app-toast-stack .toast.front');
  await expect(app.rows).toHaveCount(1);
  await expect(toast).toBeVisible();
  await expect(toast).toContainText('Story removed');
  await expect(toast.getByRole('button', { name: 'Close' })).toHaveCount(1);
  expect(await savedIds(page)).toHaveLength(1);
});

test('A screen reader gets the save message @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await openList(app);
  const status = page.locator('app-toast-stack [aria-live="polite"]');

  await app.bookmark(0).click();

  await expect(status).toContainText('Story saved');
  await expect(app.bookmark(0)).toBeFocused();
});

test('The toast closes by itself @e2e', async ({ page }) => {
  await page.clock.install();
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(0).click();
  const toast = page.locator('app-toast-stack .toast');
  await expect(toast).toBeVisible();

  await page.clock.runFor(TOAST_MS);

  await expect(toast).toBeHidden();
});

test('The Close button closes the toast at once @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(0).click();
  const toast = page.locator('app-toast-stack .toast');
  await expect(toast).toBeVisible();

  await toast.getByRole('button', { name: 'Close' }).click();

  await expect(toast).toBeHidden();
});

test('The toast does not cover the header controls @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(0).click();
  await expect(page.locator('app-toast-stack .toast')).toBeVisible();

  const before = await page.locator('html').getAttribute('data-theme');
  await app.theme.click({ timeout: 2000 });

  await expect(page.locator('html')).not.toHaveAttribute('data-theme', before ?? '');
});

test('The toasts stay while the reader points at them, and close after the pointer leaves @e2e', async ({
  page,
}) => {
  await page.clock.install();
  const app = new AppPage(page);
  await openList(app);
  await app.bookmark(0).click();
  await app.bookmark(0).click();
  const toasts = page.locator('app-toast-stack .toast');
  await expect(toasts).toHaveCount(2);

  await page.locator('app-toast-stack .toast.front').hover();
  await page.clock.runFor(TOAST_MS * 2);
  await expect(toasts).toHaveCount(2);

  await page.mouse.move(5, 5);
  await page.clock.runFor(TOAST_MS);
  await expect(toasts).toHaveCount(0);
});
