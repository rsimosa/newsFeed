import { test } from '../fixtures.js';
import { AppPage } from '../app-page.js';

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1100, height: 800 },
];

for (const viewport of VIEWPORTS) {
  test(`Accessibility at ${viewport.width}x${viewport.height} @e2e`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const app = new AppPage(page);
    await app.open();
    await app.expectNoAxeViolations();
  });
}
