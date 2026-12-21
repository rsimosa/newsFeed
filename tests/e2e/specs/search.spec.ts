import { expect, test } from '../fixtures.js';
import { AppPage, captionText, PAGE_SIZE, STORY_COUNT } from '../app-page.js';

const CLEARS = [
  {
    name: 'An empty search',
    clear: async (app: AppPage) => app.search.fill(''),
  },
  {
    name: 'The clear button empties the search',
    clear: async (app: AppPage) =>
      app.page.locator('app-search-field button[aria-label="Clear search"]').click(),
  },
];

for (const { name, clear } of CLEARS) {
  test(`${name} @e2e`, async ({ page }) => {
    const app = new AppPage(page);
    await app.open();
    await expect(page.locator('app-search-field button[aria-label="Clear search"]')).toHaveCount(0);
    await app.search.fill('rust');
    await expect(page).toHaveURL(/search=rust/);

    await clear(app);

    await expect(app.search).toHaveValue('');
    await expect(page).not.toHaveURL(/search=/);
    await expect(app.rows).toHaveCount(PAGE_SIZE);
    await expect(app.caption).toHaveText(captionText(1, PAGE_SIZE, STORY_COUNT));
  });
}

test('A search without a result @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.search.fill('xyz');

  const state = page.getByRole('status').filter({ hasText: 'No stories match' });
  await expect(state.getByText('No stories match "xyz"')).toBeVisible();
  await expect(state.getByRole('button', { name: 'Clear search' })).toBeVisible();
  await expect(app.pager).toHaveCount(0);

  await state.getByRole('button', { name: 'Clear search' }).click();

  await expect(app.rows).toHaveCount(PAGE_SIZE);
  await expect(app.search).toHaveValue('');
});

test('A search finds a topic @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.search.fill('kubernetes');

  await expect(page).toHaveURL(/search=kubernetes/);
  await expect(app.rows.first()).toContainText(/kubernetes/i);
});

test('A link holds the search @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await page.goto('/?search=rust&page=2');

  await expect(app.search).toHaveValue('rust');
  await expect(app.caption).toHaveText(/^\s*Showing 11-\d+ of \d+ stories\s*$/);
  await expect(app.rows.first()).toContainText('Rust');
  expect(await app.rows.count()).toBeLessThanOrEqual(PAGE_SIZE);
});

test('The user finds a story @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.search.fill('rust');
  await expect(page).toHaveURL(/search=rust/);
  await expect(app.caption).toHaveText(/^\s*Showing 1-10 of \d+ stories\s*$/);
  await expect(app.rows.first()).toContainText('Rust');

  await app.next.click();

  await expect(app.caption).toHaveText(/^\s*Showing 11-\d+ of \d+ stories\s*$/);
  await expect(page).toHaveURL(/search=rust/);
  await expect(page).toHaveURL(/page=2/);
  await expect(app.rows.first()).toContainText('Rust');
});
