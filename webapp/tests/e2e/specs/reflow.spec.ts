import { expect, test } from '../fixtures.js';
import { AppPage } from '../app-page.js';

const NARROWEST = { width: 320, height: 640 };
const SCREENS = [
  { name: 'The list', openComments: false },
  { name: 'An open comments panel', openComments: true },
];
const LANGUAGES = [
  { name: 'en', locale: 'en-US' },
  { name: 'es', locale: 'es-ES' },
];
const SEGMENT_WIDTHS = [900, 1100];
const FEED_SEGMENTS = 7;

for (const { name: language, locale } of LANGUAGES) {
  test.describe(`In ${language}`, () => {
    test.use({ locale });

    for (const { name, openComments } of SCREENS) {
      test(`${name} fits a 320 px wide screen with no sideways scroll ${language} @e2e`, async ({
        page,
      }) => {
        await page.setViewportSize(NARROWEST);
        const app = new AppPage(page);
        await app.open();
        if (openComments) {
          await app.rows
            .first()
            .getByRole('button', { name: /^(Show comments|Mostrar comentarios)/ })
            .click();
          await app.settle();
        }

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }

    for (const width of SEGMENT_WIDTHS) {
      test(`All feed segments show in full at ${width} px with no sideways scroll ${language} @e2e`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 800 });
        const app = new AppPage(page);
        await app.open();
        await app.settle();

        const radios = page.locator('app-feed-chips .feeds').getByRole('radio');
        await expect(radios).toHaveCount(FEED_SEGMENTS);
        const clipped = await radios.evaluateAll((nodes) =>
          nodes.map((node) => {
            const box = node.getBoundingClientRect();
            const content = node.querySelector('.mat-button-toggle-label-content') as HTMLElement;
            return {
              inside: box.left >= 0 && box.right <= document.documentElement.clientWidth,
              textFits: content.scrollWidth <= content.clientWidth,
              visible: box.width > 0,
            };
          }),
        );
        expect(clipped.every((item) => item.inside && item.textFits && item.visible)).toBe(true);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  });
}
