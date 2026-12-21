import { expect, test } from '../fixtures.js';
import { AppPage, PAGE_SIZE } from '../app-page.js';

test('The sort select has four options @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);

  await app.sort.click();
  await expect(page.locator('.select-panel').getByRole('option')).toHaveText([
    'Top ranked',
    'Most points',
    'Most discussed',
    'Newest first',
  ]);
  await expect(app.sort.locator('.mat-mdc-select-value-text')).toHaveText('Top ranked');
});

test('The reader sorts by points @e2e', async ({ page, fakeHn }) => {
  const stories = await fakeHn.stories();
  const best = stories.reduce((a, b) => (a.score >= b.score ? a : b));
  const app = new AppPage(page);
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);

  await app.chooseSort('Most points');

  await expect(page).toHaveURL(/sort=points/);
  await expect(app.sort).toHaveText('Most points');
  await expect(app.rows.first()).toContainText(best.title);
  const points = await app.rows
    .locator('td.c-points')
    .evaluateAll((cells) => cells.map((cell) => Number(cell.textContent?.replace(/\D/g, ''))));
  expect(points).toEqual([...points].sort((a, b) => b - a));
});

test('The reader sorts by newest and back to rank @e2e', async ({ page, fakeHn }) => {
  const stories = await fakeHn.stories();
  const newest = stories.reduce((a, b) => (a.time >= b.time ? a : b));
  const app = new AppPage(page);
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);

  await app.chooseSort('Newest first');

  await expect(page).toHaveURL(/sort=newest/);
  await expect(app.rows.first()).toContainText(newest.title);

  await app.chooseSort('Top ranked');

  await expect(page).not.toHaveURL(/sort=/);
  await expect(app.rows.first()).toContainText(stories[0].title);
});

test('A link holds the link filter @e2e', async ({ page, fakeHn }) => {
  const withLink = (await fakeHn.stories()).filter((story) => story.url !== undefined).length;
  const app = new AppPage(page);
  await app.open('/?hasLink=true');

  await expect(app.caption).toContainText(`of ${withLink} stories`);
  await expect(app.rows.locator('.domain', { hasText: 'news.ycombinator.com' })).toHaveCount(0);
});
