import { expect, test, type FakeItem } from '../fixtures.js';
import { AppPage, PAGE_SIZE } from '../app-page.js';

const PHONE = { width: 390, height: 844 };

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

const SORTS = [
  {
    label: 'Most points',
    param: 'points',
    cell: 'td.c-points',
    top: (stories: FakeItem[]) => stories.reduce((a, b) => (a.score >= b.score ? a : b)),
  },
  {
    label: 'Most discussed',
    param: 'comments',
    cell: 'a.comments',
    top: (stories: FakeItem[]) =>
      stories.reduce((a, b) => ((a.descendants ?? 0) >= (b.descendants ?? 0) ? a : b)),
  },
];

for (const { label, param, cell, top } of SORTS) {
  test(`The reader sorts by ${param} @e2e`, async ({ page, fakeHn }) => {
    const best = top(await fakeHn.stories());
    const app = new AppPage(page);
    await app.open();
    await expect(app.rows).toHaveCount(PAGE_SIZE);

    await app.chooseSort(label);

    await expect(page).toHaveURL(new RegExp(`sort=${param}`));
    await expect(app.sort).toHaveText(label);
    await expect(app.rows.first()).toContainText(best.title);
    const counts = await app.rows
      .locator(cell)
      .evaluateAll((cells) => cells.map((item) => Number(item.textContent?.replace(/\D/g, ''))));
    expect(counts).toEqual([...counts].sort((a, b) => b - a));
  });
}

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

test('The reader changes the sort on a phone @e2e', async ({ page, fakeHn }) => {
  const stories = await fakeHn.stories();
  const newest = stories.reduce((a, b) => (a.time >= b.time ? a : b));
  await page.setViewportSize(PHONE);
  const app = new AppPage(page);
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);

  await app.chooseSort('Newest first');

  await expect(app.rows.first()).toContainText(newest.title);
  await expect(app.sort).toHaveText('Newest first');
  await expect(page).toHaveURL(/sort=newest/);
});

test('A link holds the link filter @e2e', async ({ page, fakeHn }) => {
  const withLink = (await fakeHn.stories()).filter((story) => story.url !== undefined).length;
  const app = new AppPage(page);
  await app.open('/?hasLink=true');

  await expect(app.caption).toContainText(`of ${withLink} stories`);
  await expect(app.rows.locator('.domain', { hasText: 'news.ycombinator.com' })).toHaveCount(0);
});

test('The rank counts the rows of the sorted page @e2e', async ({ page, fakeHn }) => {
  const stories = await fakeHn.stories('top');
  const newest = Math.max(...stories.map((story) => story.time));
  const titles = stories.filter((story) => story.time === newest).map((story) => story.title);
  const app = new AppPage(page);
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);

  await app.chooseSort('Newest first');

  await expect
    .poll(async () => {
      const text = await app.rows.first().innerText();
      return titles.some((title) => text.includes(title));
    })
    .toBe(true);
  await expect(app.rows.first().locator('td.c-rank')).toHaveText('01');
  await expect(app.rows.last().locator('td.c-rank')).toHaveText('10');
});
