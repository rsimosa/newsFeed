import { expect, test } from '../fixtures.js';
import { AppPage } from '../app-page.js';

test('The head carries the title, the description and two theme colors @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await expect(page).toHaveTitle('NewsFeed: top Hacker News stories');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /NewsFeed/);
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(2);
});

test('The robots file permits all paths @e2e', async ({ request }) => {
  const response = await request.get('/robots.txt');

  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('Allow: /');
});
