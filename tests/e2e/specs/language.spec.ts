import { expect, test } from '../fixtures.js';
import { AppPage } from '../app-page.js';

test.describe('The browser language is Spanish', () => {
  test.use({ locale: 'es-ES' });

  test('The app uses the browser language @e2e', async ({ page }) => {
    const app = new AppPage(page);
    await app.open();

    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(app.heading).toHaveText('Feed de enlaces seleccionados');
    await expect(page.getByRole('combobox', { name: 'Idioma' })).toHaveText('Español');
  });
});

test.describe('The browser language has no file', () => {
  test.use({ locale: 'fr-FR' });

  test('An unknown language @e2e', async ({ page }) => {
    const app = new AppPage(page);
    await app.open();

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(app.heading).toHaveText('Curated Link Feed');
    await expect(app.language).toHaveText('English');
  });
});

test('The reader changes the language @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.language.click();
  await page.getByRole('option', { name: 'Español' }).click();

  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(app.heading).toHaveText('Feed de enlaces seleccionados');
  await expect(page.getByRole('combobox', { name: 'Idioma' })).toHaveText('Español');
  await page.reload();
  await expect(app.heading).toHaveText('Feed de enlaces seleccionados');
  await expect(page.getByRole('combobox', { name: 'Idioma' })).toHaveText('Español');
});
