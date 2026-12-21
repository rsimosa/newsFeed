import { expect, test } from '../fixtures.js';
import { AppPage, THEME_KEY } from '../app-page.js';

test.describe('The system prefers dark colors', () => {
  test.use({ colorScheme: 'dark' });

  test('The theme follows the system @e2e', async ({ page }) => {
    const app = new AppPage(page);
    await app.open();

    await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);
    await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

test('The reader chooses a theme @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.*/);

  await page.getByRole('button', { name: 'Dark theme' }).click();

  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

for (const theme of ['light', 'dark']) {
  test(`A saved ${theme} theme sets the theme attribute @e2e`, async ({ page }) => {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [THEME_KEY, theme],
    );
    const app = new AppPage(page);
    await app.open();

    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  });
}
