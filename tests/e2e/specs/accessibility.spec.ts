import { test } from '../fixtures.js';
import { AppPage, THEME_KEY } from '../app-page.js';

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1100, height: 800 },
];
const THEMES = ['light', 'dark'];

for (const viewport of VIEWPORTS) {
  for (const theme of THEMES) {
    test(`Accessibility at ${viewport.width}x${viewport.height} in the ${theme} theme @e2e`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.addInitScript(
        ([key, value]) => localStorage.setItem(key, value),
        [THEME_KEY, theme],
      );
      const app = new AppPage(page);
      await app.open();
      await app.expectNoAxeViolations();
    });
  }
}
