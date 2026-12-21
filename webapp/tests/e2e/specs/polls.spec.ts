import { expect, test } from '../fixtures.js';
import { AppPage, captionText } from '../app-page.js';

const POLL_TITLE = /^Poll \d: which language do you use\?/;

test('The Polls toggle shows only the polls @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();
  await expect(app.polls).toHaveAttribute('aria-pressed', 'false');

  await app.polls.click();

  await expect(page).toHaveURL(/type=poll/);
  await expect(app.polls).toHaveAttribute('aria-pressed', 'true');
  await expect(app.caption).toHaveText(captionText(1, 2, 2));
  await expect(app.rows).toHaveCount(2);
  for (const title of await app.rows.locator('.title').allInnerTexts()) {
    expect(title).toMatch(POLL_TITLE);
  }

  await app.polls.click();

  await expect(page).not.toHaveURL(/type=/);
  await expect(app.polls).toHaveAttribute('aria-pressed', 'false');
});

test('The Polls filter stays after a reload and goes to page 1 @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await page.goto('/?page=3');
  await expect(app.pageButton(3)).toHaveAttribute('aria-current', 'page');

  await app.polls.click();

  await expect(page).toHaveURL(/type=poll/);
  await expect(page).not.toHaveURL(/page=/);
  await page.reload();
  await expect(app.polls).toHaveAttribute('aria-pressed', 'true');
  await expect(app.rows).toHaveCount(2);
});

test('The Jobs feed drops the type and turns Polls off @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open('/?feed=job&type=poll');

  await expect(page).not.toHaveURL(/type=/);
  await expect(page).toHaveURL(/feed=job/);
  await expect(app.polls).toBeDisabled();
  await expect(app.polls.locator('xpath=ancestor::mat-button-toggle')).toHaveAttribute(
    'title',
    'Jobs have no polls',
  );
});

test('A change to the Jobs feed drops the Polls filter @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open('/?type=poll');
  await expect(app.rows).toHaveCount(2);

  await app.chip('Jobs').click();

  await expect(page).not.toHaveURL(/type=/);
  await expect(app.polls).toBeDisabled();
  await expect(app.polls).toHaveAttribute('aria-pressed', 'false');
});

test('An empty poll list offers Show all types @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open('/?feed=new&type=poll');
  await expect(app.rows).toHaveCount(0);
  await expect(page.getByText('No polls in this feed.')).toBeVisible();

  await page.getByRole('button', { name: 'Show all types' }).click();

  await expect(page).not.toHaveURL(/type=/);
  await expect(app.polls).toHaveAttribute('aria-pressed', 'false');
  await expect(app.rows.first()).toBeVisible();
});
