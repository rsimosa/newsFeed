import { test } from '../fixtures.js';
import { AppPage, STORIES_API, THEME_KEY } from '../app-page.js';
const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1100, height: 800 },
];
const THEMES = ['light', 'dark'];
const STATES = [
  'list',
  'saved',
  'toast',
  'loading',
  'empty',
  'error',
  'feed-select-open',
  'polls-on',
] as const;

for (const state of STATES) {
  for (const viewport of VIEWPORTS) {
    if (state === 'feed-select-open' && viewport.width >= 900) {
      continue;
    }
    for (const theme of THEMES) {
      const name = `Accessibility: ${state} at ${viewport.width}x${viewport.height} in the ${theme} theme @e2e`;
      test(name, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.addInitScript(
          ([key, value]) => localStorage.setItem(key, value),
          [THEME_KEY, theme],
        );
        const app = new AppPage(page);
        let release = () => {};

        if (state === 'list') {
          await app.open();
        } else if (state === 'saved') {
          await app.open();
          await app.bookmark(0).click();
          if (viewport.width < 900) {
            await app.feedSelect.click();
            await page.getByRole('option', { name: 'Saved (1)' }).click();
          } else {
            await app.savedChip.click();
          }
          await app.rows.first().waitFor();
        } else if (state === 'toast') {
          await app.open();
          await app.bookmark(0).click();
          await page.locator('app-toast-stack .toast').waitFor();
        } else if (state === 'loading') {
          const gate = new Promise<void>((resolve) => (release = resolve));
          await page.route(STORIES_API, async (route) => {
            await gate;
            await route.continue();
          });
          await page.goto('/');
          await app.skeletons.waitFor();
        } else if (state === 'feed-select-open') {
          await app.open();
          await app.feedSelect.click();
          await page.getByRole('option', { name: 'Ask HN', exact: true }).waitFor();
        } else if (state === 'polls-on') {
          await app.open('/?type=poll');
          await app.rows.first().waitFor();
        } else if (state === 'empty') {
          await page.goto('/?search=xyz');
          await page.getByText('No stories match "xyz"').waitFor();
        } else {
          await page.route(STORIES_API, (route) => route.fulfill({ status: 503 }));
          await page.goto('/');
          await app.retry.waitFor();
        }

        try {
          await app.expectNoAxeViolations();
        } finally {
          release();
        }
      });
    }
  }
}
