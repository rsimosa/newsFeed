import { expect, test } from '../fixtures.js';
import { AppPage, PAGE_SIZE, THEME_KEY } from '../app-page.js';

const THEMES = ['light', 'dark'];

test('The author page shows the profile and the first stories, and loads no top list @e2e', async ({
  page,
  fakeHn,
}) => {
  const topListRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path === '/api/v1/stories') {
      topListRequests.push(path);
    }
  });
  const user = await fakeHn.user('ada');
  const app = new AppPage(page);

  await app.open('/authors/ada');

  await expect(app.heading).toHaveText('ada');
  await expect(page.locator('app-author-page .tile').nth(0)).toContainText(
    String(user?.karma?.toLocaleString('en-US')),
  );
  await expect(page.locator('app-author-page .profile .meta')).toContainText('Joined');
  await expect(page.locator('app-author-page .about')).toContainText('About ada');
  await expect(page.locator('app-author-page .about a')).toHaveAttribute(
    'href',
    'https://example.com/ada',
  );
  await expect(app.rows).toHaveCount(PAGE_SIZE);
  await expect(app.caption).toContainText(/Showing 1-10 of \d+ stories/);
  expect(topListRequests).toEqual([]);
});

test('The author page says it loads, then sets the title and focuses the heading @e2e', async ({
  page,
}) => {
  let release!: () => void;
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/v1/authors/ada/stories*', async (route) => {
    await released;
    await route.continue();
  });
  const app = new AppPage(page);

  await app.open('/authors/ada');

  const live = page.locator('app-author-page > p.visually-hidden[role="status"]');
  await expect(live).toHaveText('Loading author');
  await expect(page.locator('app-author-page .card')).toHaveAttribute('aria-busy', 'true');
  release();
  await expect(app.rows).toHaveCount(PAGE_SIZE);
  await expect(live).toHaveText('');
  await expect(page).toHaveTitle('ada · NewsFeed');
  await expect(app.heading).toBeFocused();
});

test('An author link in the list opens the author page, and the author page shows plain names @e2e', async ({
  page,
  fakeHn,
}) => {
  const first = (await fakeHn.stories())[0];
  const app = new AppPage(page);
  await app.open();
  await expect(app.rows).toHaveCount(PAGE_SIZE);

  await app.rows.first().locator('.by-line a.author').click();

  await expect(page).toHaveURL(new RegExp(`/authors/${first.by}$`));
  await expect(app.heading).toHaveText(first.by ?? '');
  await expect(app.rows.first()).toBeVisible();
  await expect(page.locator('app-story-table a.author')).toHaveCount(0);
});

test('The author page pages forward and Back returns to page 1 @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open('/authors/ada');
  await expect(app.rows).toHaveCount(PAGE_SIZE);

  await app.next.click();

  await expect(page).toHaveURL(/\/authors\/ada\?page=2$/);
  await expect(app.caption).toContainText('Showing 11-11 of 11 stories');

  await page.goBack();

  await expect(page).toHaveURL(/\/authors\/ada$/);
  await expect(app.caption).toContainText(/Showing 1-10 of /);
});

test('An unknown author shows the not found text and a link back @e2e', async ({ page }) => {
  const app = new AppPage(page);

  await app.open('/authors/nobody');

  await expect(page.getByText('No author with this name.')).toBeVisible();
  const back = page.getByRole('link', { name: 'Back to stories' });
  await expect(back).toHaveAttribute('href', '/');
  await back.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(app.rows).toHaveCount(PAGE_SIZE);
});

for (const theme of THEMES) {
  test(`The author page has no axe violation in the ${theme} theme @e2e`, async ({ page }) => {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [THEME_KEY, theme],
    );
    const app = new AppPage(page);
    await app.open('/authors/ada');
    await expect(app.rows).toHaveCount(PAGE_SIZE);

    await app.expectNoAxeViolations();
  });
}
