import { expect, test } from '../fixtures.js';
import {
  AppPage,
  captionText,
  holdStories,
  PAGE_COUNT,
  PAGE_SIZE,
  STORY_COUNT,
} from '../app-page.js';

const FIRST_PAGE = captionText(1, PAGE_SIZE, STORY_COUNT);
const SECOND_PAGE = captionText(PAGE_SIZE + 1, PAGE_SIZE * 2, STORY_COUNT);
const LAST_PAGE = captionText((PAGE_COUNT - 1) * PAGE_SIZE + 1, STORY_COUNT, STORY_COUNT);

test('The reader goes to the next page @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();
  await expect(app.caption).toHaveText(FIRST_PAGE);

  await app.next.click();

  await expect(app.caption).toHaveText(SECOND_PAGE);
  await expect(app.next).toBeFocused();
});

test('The keyboard moves two pages with two Enter presses on Next @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.next.focus();
  await page.keyboard.press('Enter');
  await expect(app.pageButton(2)).toHaveAttribute('aria-current', 'page');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/page=3/);
  await expect(app.next).toBeFocused();
});

test('The focus stays in the pager when the reader goes to the last page @e2e', async ({
  page,
}) => {
  const app = new AppPage(page);
  await app.open();

  await app.last.click();

  await expect(page).toHaveURL(new RegExp(`page=${PAGE_COUNT}`));
  await expect(app.pager.locator(':focus')).toHaveCount(1);
  await expect(app.last).toBeDisabled();
});

test('The first page has no previous page @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await expect(app.caption).toHaveText(FIRST_PAGE);
  await expect(app.first).toBeDisabled();
  await expect(app.previous).toBeDisabled();
  await expect(app.next).toBeEnabled();
  await expect(app.pageButton(1)).toHaveAttribute('aria-current', 'page');
});

test('The Back button returns to the previous page @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();
  await app.next.click();
  await expect(app.caption).toHaveText(SECOND_PAGE);
  await expect(page).toHaveURL(/page=2/);

  await page.goBack();

  await expect(app.caption).toHaveText(FIRST_PAGE);
});

test('The reader jumps to a numbered page @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.pageButton(PAGE_COUNT).click();

  await expect(app.caption).toHaveText(LAST_PAGE);
  await expect(app.pageButton(PAGE_COUNT)).toHaveAttribute('aria-current', 'page');
  await expect(app.next).toBeDisabled();
  await expect(app.last).toBeDisabled();
});

const TYPED_PAGES = [
  { name: 'The reader goes to a page by number', typed: '2', caption: SECOND_PAGE },
  { name: 'A page number out of range', typed: '99', caption: LAST_PAGE },
];

for (const { name, typed, caption } of TYPED_PAGES) {
  test(`${name} @e2e`, async ({ page }) => {
    const app = new AppPage(page);
    await app.open();

    await app.goTo.fill(typed);
    await app.go.click();

    await expect(app.caption).toHaveText(caption);
  });
}

test('A slow page shows the skeleton @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();
  const release = await holdStories(page, (url) => url.searchParams.get('page') === '2');

  await app.next.click();

  await expect(app.skeletons).toBeVisible();
  await expect(page.getByRole('status', { name: 'Loading stories' })).toBeAttached();
  await expect(app.rows).toHaveCount(0);
  release();
  await expect(app.caption).toHaveText(SECOND_PAGE);
  await expect(app.skeletons).toHaveCount(0);
  await expect(app.rows).toHaveCount(PAGE_SIZE);
});

test('A page that loaded before comes from the cache @e2e', async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/v1/stories')) {
      requests.push(request.url());
    }
  });
  const app = new AppPage(page);
  await app.open();
  await app.next.click();
  await expect(app.caption).toHaveText(SECOND_PAGE);
  expect(requests).toHaveLength(2);

  await app.previous.click();

  await expect(app.caption).toHaveText(FIRST_PAGE);
  expect(requests).toHaveLength(2);
});

test('The summary names the page and the total @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await expect(page.locator('p.summary[aria-hidden]')).toHaveText(FIRST_PAGE);
  await expect(app.pager).toContainText(`Page 1 of ${PAGE_COUNT}, ${STORY_COUNT} total links`);
});

test('The phone pager jumps to a typed page from the sheet @e2e', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const app = new AppPage(page);
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);
  const pill = app.pager.locator('button.compact');
  const sheet = app.pager.locator('.go-group');

  await expect(sheet).toBeHidden();
  await pill.click();
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('spinbutton')).toBeFocused();

  await sheet.getByRole('spinbutton').fill('99');
  await page.keyboard.press('Enter');

  await expect(sheet).toBeHidden();
  await expect(pill).toContainText(`${PAGE_COUNT} / ${PAGE_COUNT}`);
  await expect(pill).toBeFocused();
});
