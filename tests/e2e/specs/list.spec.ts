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
  await expect(app.caption).toHaveText('Showing 1-10 of 45 stories');
  await expect(page.locator('p.summary[aria-hidden]')).toHaveText('Showing 1-10 of 45 stories');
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
  await expect(row.locator('a.comments')).toBeVisible();
});
