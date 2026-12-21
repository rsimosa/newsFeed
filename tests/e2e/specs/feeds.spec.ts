import { expect, test } from '../fixtures.js';
import { AppPage, captionText, PAGE_SIZE } from '../app-page.js';

const FEEDS = [
  { chip: 'New', feed: 'new', list: 'new', total: 45 },
  { chip: 'Best', feed: 'best', list: 'best', total: 20 },
  { chip: 'Jobs', feed: 'job', list: 'job', total: 6 },
] as const;

test('The chips show the feeds @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  for (const name of ['All stories', 'New', 'Best', 'Jobs']) {
    await expect(app.chip(name)).toBeVisible();
  }
  await expect(app.chips.getByRole('radio')).toHaveCount(5);
  await expect(app.savedChip).toBeDisabled();
  await expect(app.trending).toBeVisible();
  await expect(app.chip('All stories')).toHaveAttribute('aria-checked', 'true');
  await expect(app.trending).toHaveAttribute('aria-pressed', 'false');
});

for (const { chip, feed, list, total } of FEEDS) {
  test(`The reader opens the ${chip} feed @e2e`, async ({ page, fakeHn }) => {
    const stories = await fakeHn.stories(list);
    const app = new AppPage(page);
    await app.open();

    await app.chip(chip).click();

    await expect(page).toHaveURL(new RegExp(`feed=${feed}`));
    await expect(app.chip(chip)).toHaveAttribute('aria-checked', 'true');
    await expect(app.chip('All stories')).toHaveAttribute('aria-checked', 'false');
    const shown = Math.min(PAGE_SIZE, total);
    await expect(app.caption).toHaveText(captionText(1, shown, total));
    await expect(app.rows).toHaveCount(shown);
    await expect(app.rows.first().locator('a.title')).toContainText(stories[0].title);
  });
}

test('A feed link holds the feed @e2e', async ({ page, fakeHn }) => {
  const jobs = await fakeHn.stories('job');
  const app = new AppPage(page);
  await page.goto('/?feed=job');

  await expect(app.chip('Jobs')).toHaveAttribute('aria-checked', 'true');
  await expect(app.rows).toHaveCount(jobs.length);
  for (const [index, job] of jobs.entries()) {
    const row = app.rows.nth(index);
    await expect(row.locator('a.title')).toContainText(job.title);
    await expect(row.locator('a.title')).toHaveAttribute('href', job.url ?? '');
  }
});

test('All stories returns to the top feed @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await page.goto('/?feed=best');
  await expect(app.caption).toHaveText(captionText(1, PAGE_SIZE, 20));

  await app.chip('All stories').click();

  await expect(page).not.toHaveURL(/feed=/);
  await expect(app.caption).toHaveText(captionText(1, PAGE_SIZE, 45));
});

test('A change of feed goes to page 1 @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await page.goto('/?page=3');
  await expect(app.pageButton(3)).toHaveAttribute('aria-current', 'page');

  await app.chip('New').click();

  await expect(page).not.toHaveURL(/page=/);
  await expect(app.pageButton(1)).toHaveAttribute('aria-current', 'page');
});

test('The Trending toggle keeps the hot stories @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);

  await app.trending.click();

  await expect(page).toHaveURL(/trending=true/);
  await expect(app.trending).toHaveAttribute('aria-pressed', 'true');
  await expect(app.chip('All stories')).toHaveAttribute('aria-checked', 'true');
  await expect(app.caption).not.toHaveText(captionText(1, PAGE_SIZE, 45));
  expect(await app.rows.count()).toBeGreaterThan(0);

  await app.trending.click();

  await expect(page).not.toHaveURL(/trending=/);
  await expect(app.trending).toHaveAttribute('aria-pressed', 'false');
  await expect(app.caption).toHaveText(captionText(1, PAGE_SIZE, 45));
  await expect(app.rows).toHaveCount(PAGE_SIZE);
});
