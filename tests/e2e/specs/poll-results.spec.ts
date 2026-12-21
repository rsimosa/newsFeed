import { expect, test, type Page } from '../fixtures.js';
import { AppPage, STORIES_API } from '../app-page.js';

const OPTIONS = [
  { id: '9001', text: 'Yes', votes: 15 },
  { id: '9002', text: 'No', votes: 5 },
  { id: '9003', text: 'Maybe', votes: 0 },
];

/**
 * Turns the first story of each answer into a poll with no comments. The API keeps its snapshot for
 * minutes, so a poll that the fake server gets after the start would not show in this run.
 */
async function showPoll(page: Page): Promise<void> {
  await page.route(STORIES_API, async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.items[0] = {
      ...body.items[0],
      title: 'Poll: Which answer do you pick?',
      commentCount: 0,
      type: 'Poll',
      poll: { optionCount: OPTIONS.length, options: OPTIONS },
    };
    await route.fulfill({ response, json: body });
  });
  await page.route('**/api/v1/stories/*/comments', (route) =>
    route.fulfill({ json: { items: [] } }),
  );
}

test('A user reads the results of a poll @e2e', async ({ page }) => {
  await showPoll(page);
  const app = new AppPage(page);
  await app.open();
  const row = app.rows.first();

  await expect(row.locator('.tag')).toHaveText('Poll');
  await expect(app.rows.nth(1).locator('.tag')).toHaveCount(0);
  const arrow = row.locator('button.expand');
  await expect(arrow).toBeEnabled();
  await expect(arrow).toHaveAccessibleName('Show poll results');
  await arrow.click();

  await expect(arrow).toHaveAccessibleName('Hide poll results');
  const results = page.locator('tr.details.open app-poll-results');
  await expect(results.getByRole('list', { name: 'Poll results' })).toBeVisible();
  const items = results.getByRole('listitem');
  await expect(items).toHaveCount(OPTIONS.length);
  await expect(items.nth(0)).toContainText('Yes');
  await expect(items.nth(0)).toContainText('15 votes, 75%');
  await expect(items.nth(1)).toContainText('No');
  await expect(items.nth(1)).toContainText('5 votes, 25%');
  await expect(items.nth(2)).toContainText('Maybe');
  await expect(items.nth(2)).toContainText('0 votes, 0%');
  await expect(page.locator('tr.details.open app-story-comments')).toContainText(
    'No comments to show yet.',
  );
  await app.expectNoAxeViolations();
});
