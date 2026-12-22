import { expect, test } from '../fixtures.js';
import { AppPage } from '../app-page.js';
import type { JSHandle, Page } from '@playwright/test';

const MAX_STOPS = 120;
const FOCUS_PAD = 6;
const VIEWPORTS = [
  { name: 'a desktop', width: 1280, height: 800, feedStop: 'All stories' },
  { name: 'a phone', width: 390, height: 844, feedStop: 'Filter stories' },
];

interface Stop {
  label: string;
  isBody: boolean;
  focusVisible: boolean;
  hidden: boolean;
  covered: boolean;
}

async function describeFocus(page: Page): Promise<Stop> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const box = el.getBoundingClientRect();
    const atCenter = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return {
      label: el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? el.tagName,
      isBody: el === document.body,
      focusVisible: el.matches(':focus-visible'),
      hidden: box.width === 0 || box.height === 0,
      covered: atCenter === null || !(el === atCenter || el.contains(atCenter)),
    };
  });
}

async function clipOf(handle: JSHandle<HTMLElement>) {
  const box = await handle.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });
  return {
    x: Math.max(0, box.x - FOCUS_PAD),
    y: Math.max(0, box.y - FOCUS_PAD),
    width: box.width + FOCUS_PAD * 2,
    height: box.height + FOCUS_PAD * 2,
  };
}

async function focusedPicture(page: Page): Promise<Buffer> {
  const handle = await page.evaluateHandle(() => document.activeElement as HTMLElement);
  return page.screenshot({ clip: await clipOf(handle), animations: 'disabled' });
}

for (const viewport of VIEWPORTS) {
  test(`The Tab key visits the controls in reading order on ${viewport.name} @e2e`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const app = new AppPage(page);
    await app.open();

    const labels: string[] = [];
    for (let i = 0; i < MAX_STOPS; i++) {
      await page.keyboard.press('Tab');
      const stop = await describeFocus(page);
      if (stop.isBody) {
        break;
      }
      labels.push(stop.label);
      if (labels.length > 6 && labels[labels.length - 1] === labels[0]) {
        break;
      }
    }

    expect(labels.slice(0, 9)).toEqual([
      'Skip to the list',
      'NewsFeed',
      'Language',
      'Dark theme',
      viewport.feedStop,
      'Trending',
      'Polls',
      'Search',
      'Sort by',
    ]);
    expect(labels).toContain('Next');
  });

  test(`Each focused control shows a focus mark and is not covered on ${viewport.name} @e2e`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const app = new AppPage(page);
    await app.open();
    await app.settle();

    const problems: string[] = [];
    for (let i = 0; i < MAX_STOPS; i++) {
      await page.keyboard.press('Tab');
      const stop = await describeFocus(page);
      if (stop.isBody) {
        break;
      }
      if (!stop.focusVisible) {
        problems.push(`${stop.label}: no :focus-visible`);
      }
      if (stop.covered) {
        problems.push(`${stop.label}: covered by another element`);
      }
      const focused = await focusedPicture(page);
      const handle = await page.evaluateHandle(() => document.activeElement as HTMLElement);
      await handle.evaluate((el) => el.blur());
      const blurred = await page.screenshot({ clip: await clipOf(handle), animations: 'disabled' });
      await handle.evaluate((el) => el.focus());
      if (focused.equals(blurred)) {
        problems.push(`${stop.label}: looks the same with and without focus`);
      }
    }

    expect(problems).toEqual([]);
  });
}

test('The keyboard alone changes the sort @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.sort.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/sort=comments/);
  await expect(app.sort).toHaveText('Most discussed');
  await expect(app.sort).toBeFocused();
});

test('Escape closes the sort list and the focus stays on the sort @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.sort.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('option').first()).toBeVisible();
  await page.keyboard.press('Escape');

  await expect(page.getByRole('option', { name: 'Newest first' })).toHaveCount(0);
  await expect(app.sort).toBeFocused();
});

test('The keyboard alone picks Show HN in the feed select on a phone @e2e', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const app = new AppPage(page);
  await app.open();

  await app.feedSelect.focus();
  await page.keyboard.press('Enter');
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('ArrowDown');
  }
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/feed=show/);
  await expect(app.feedSelect).toHaveText('Show HN');
  await expect(app.feedSelect).toBeFocused();
});

test('The arrow keys move between the chips and Space picks one @e2e', async ({ page }) => {
  const app = new AppPage(page);
  await app.open();

  await app.chip('All stories').focus();
  await page.keyboard.press('ArrowRight');
  await expect(app.chip('New')).toBeFocused();
  await page.keyboard.press('Space');

  await expect(page).toHaveURL(/feed=new/);
  await expect(app.chip('New')).toHaveAttribute('aria-checked', 'true');
});
