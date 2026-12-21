import { expect, test } from '../fixtures.js';
import { AppPage } from '../app-page.js';

const NARROWEST = { width: 320, height: 640 };
const SCREENS = [
  { name: 'The list', openComments: false },
  { name: 'An open comments panel', openComments: true },
];

for (const { name, openComments } of SCREENS) {
  test(`${name} fits a 320 px wide screen with no sideways scroll @e2e`, async ({ page }) => {
    await page.setViewportSize(NARROWEST);
    const app = new AppPage(page);
    await app.open();
    if (openComments) {
      await app.rows.first().getByRole('button', { name: 'Show comments' }).click();
      await app.settle();
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
