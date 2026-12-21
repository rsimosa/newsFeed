import { expect, test } from '../fixtures.js';
import { AppPage } from '../app-page.js';

const DISCUSSION_HOST = 'news.ycombinator.com';
const ARTICLE_HOST = 'example.com';
const PAGE_SIZE = 10;
const PHONE = { width: 360, height: 800 };

test('The reader opens the list @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await expect(app.heading).toHaveText('Curated Link Feed');
  await expect(app.updated).toHaveText(/^Updated \S/);
  await expect(app.caption).toHaveText('Showing 1-10 of 47 stories');
  await expect(page.locator('p.summary[aria-hidden]')).toHaveText('Showing 1-10 of 47 stories');
  await expect(app.rows).toHaveCount(PAGE_SIZE);
  await expect(app.table.getByRole('columnheader')).toHaveText([
    '#',
    'Story & domain',
    'Points',
    'Comments',
    'Posted',
    'Actions',
  ]);
  await expect(app.table.locator('thead button')).toHaveCount(0);
});

test('The header shows the brand and the controls, and the Saved chip shows the count @e2e', async ({
  page,
}) => {
  const app = new AppPage(page);
  await app.open();

  await expect(page.locator('header .brand-name')).toHaveText('NewsFeed');
  await expect(app.chip('All stories')).toHaveAttribute('aria-checked', 'true');
  await expect(app.savedChip).toHaveAttribute('aria-checked', 'false');
  await expect(app.savedChip.locator('.segmented-count')).toHaveText('0');
  await expect(app.updated).toHaveText(/^Updated \S/);
  await expect(app.language).toHaveText('English');
  await expect(app.theme).toBeVisible();
  await expect(app.sort).toHaveText('Top ranked');
  await expect(app.search).toHaveAttribute('placeholder', 'Filter by title or domain...');
});

test('The table has no column sort and a closed arrow per story with comments @e2e', async ({
  page,
}) => {
  const app = new AppPage(page);
  await app.open();

  await expect(app.table.locator('thead button')).toHaveCount(0);
  await expect(app.rows.locator('[aria-expanded="true"]')).toHaveCount(0);
  await expect(app.rows.first().getByRole('button')).toHaveCount(2);
  await expect(app.rows.first().locator('button.expand')).toHaveAttribute('aria-expanded', 'false');
  await expect(app.bookmark(0)).toHaveAccessibleName('Save link');
});

test('A story has a link @e2e', async ({ page }) => {
  await page
    .context()
    .route(`https://${ARTICLE_HOST}/**`, (route) => route.fulfill({ body: 'story' }));
  const app = new AppPage(page);
  await app.open();

  const row = app.rows.filter({ has: page.locator('.domain', { hasText: ARTICLE_HOST }) }).first();
  const link = row.locator('a.title');
  await expect(link).toHaveAttribute('href', new RegExp(`^https://${ARTICLE_HOST}/`));
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(row.locator('.domain')).toHaveText(ARTICLE_HOST);
  const href = (await link.getAttribute('href')) ?? '';
  const popup = page.waitForEvent('popup');
  await link.click();
  expect((await popup).url()).toBe(href);
});

test('A story has no link @e2e', async ({ page }) => {
  await page
    .context()
    .route(`https://${DISCUSSION_HOST}/**`, (route) => route.fulfill({ body: 'discussion' }));
  const app = new AppPage(page);
  await app.open();

  const row = app.rows
    .filter({ has: page.locator('.domain', { hasText: DISCUSSION_HOST }) })
    .first();
  const link = row.locator('a.title');
  await expect(link).toHaveAttribute(
    'href',
    new RegExp(`^https://${DISCUSSION_HOST}/item\\?id=\\d+$`),
  );
  await expect(link).toHaveAttribute('target', '_blank');
  const href = (await link.getAttribute('href')) ?? '';
  const popup = page.waitForEvent('popup');
  await link.click();
  expect((await popup).url()).toBe(href);
});

test('The comments link opens the discussion @e2e', async ({ page, fakeHn }) => {
  const [first] = await fakeHn.stories();
  const hnPage = `https://${DISCUSSION_HOST}/item?id=${first.id}`;
  await page.context().route(hnPage, (route) => route.fulfill({ body: 'discussion' }));
  const app = new AppPage(page);
  await app.open();

  const comments = app.rows.first().locator('a.comments');
  await expect(comments).toHaveAttribute('href', hnPage);
  await expect(comments).toHaveAttribute('target', '_blank');
  await expect(comments).toHaveAccessibleName(
    new RegExp(`^(${first.descendants ?? 0} comments|1 comment)$`),
  );
  const popup = page.waitForEvent('popup');
  await comments.click();
  expect((await popup).url()).toBe(hnPage);
});

test('A phone shows cards @e2e', async ({ page }) => {
  await page.setViewportSize(PHONE);
  const app = new AppPage(page);
  await app.open();

  await expect(app.rows).toHaveCount(PAGE_SIZE);
  await expect(app.table.locator('tr.head')).toBeHidden();
  const row = app.rows.first();
  await expect(row.locator('a.title')).toBeVisible();
  await expect(row.locator('.age-line')).toBeVisible();
  await expect(row.locator('td.c-points')).toBeVisible();
  await expect(row.locator('button.expand .expand-text')).toBeVisible();
  await expect(row.locator('a.comments')).toBeHidden();
});
