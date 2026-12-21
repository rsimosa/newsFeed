import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';

/** The axe rule sets that the target covers: WCAG 2.0 to 2.2 at levels A and AA. */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** The localStorage key of the theme. */
export const THEME_KEY = 'newsfeed.theme';

/** The glob of the stories endpoint of the API. */
export const STORIES_API = '**/api/v1/stories{,?*}';

/** The locators and actions of the app page. */
export class AppPage {
  readonly heading: Locator;
  readonly table: Locator;
  readonly caption: Locator;
  readonly rows: Locator;
  readonly language: Locator;
  readonly retry: Locator;
  readonly skeletons: Locator;
  readonly theme: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
    this.table = page.getByRole('table');
    this.caption = page.locator('#story-table-caption');
    this.rows = this.table.locator('tbody tr.row');
    this.language = page.getByRole('combobox', { name: 'Language' });
    this.retry = page.getByRole('button', { name: 'Retry' });
    this.theme = page.getByRole('button', { name: 'Dark theme' });
    this.skeletons = page.locator('app-story-table-skeleton');
  }

  /** Opens a path and waits until the app shell shows. */
  async open(path = '/'): Promise<void> {
    await this.page.goto(path);
    await expect(this.page.locator('app-root')).toBeVisible();
  }

  /** Waits until every finite animation or transition ends, so a color reading is stable. */
  async settle(): Promise<void> {
    await this.page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
    );
  }

  /** Fails when an axe scan of the page finds a violation. */
  async expectNoAxeViolations(): Promise<void> {
    await this.settle();
    const results = await new AxeBuilder({ page: this.page }).withTags(WCAG_TAGS).analyze();
    const summary = results.violations.map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      targets: violation.nodes.map((node) => node.target.join(' ')),
    }));
    expect(summary, 'axe violations').toEqual([]);
  }
}

/** Holds the answers of the stories endpoint until release runs. */
export async function holdStories(
  page: Page,
  when: (url: URL) => boolean = () => true,
): Promise<() => void> {
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  await page.route(STORIES_API, async (route) => {
    if (when(new URL(route.request().url()))) {
      await gate;
    }
    await route.continue();
  });
  return release;
}
