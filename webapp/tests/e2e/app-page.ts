import AxeBuilder from '@axe-core/playwright';
import { expect, type Locator, type Page } from '@playwright/test';

/** The axe rule sets that the target covers: WCAG 2.0 to 2.2 at levels A and AA. */
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** The localStorage key of the saved stories. */
export const SAVED_KEY = 'newsfeed.saved';

/** The localStorage key of the theme. */
export const THEME_KEY = 'newsfeed.theme';

/** The number of rows on a full page. The app asks the API for this page size. */
export const PAGE_SIZE = 10;

/** The number of stories of the fake server. */
export const STORY_COUNT = 47;

/** The number of pages of the fake story set. */
export const PAGE_COUNT = Math.ceil(STORY_COUNT / PAGE_SIZE);

/** The glob of the stories endpoint of the API. */
export const STORIES_API = '**/api/v1/stories{,?*}';

/** Writes the caption text of the table in English, for example "Showing 1-10 of 45 stories". */
export function captionText(from: number, to: number, total: number): string {
  return `Showing ${from}-${to} of ${total} stories`;
}

/** The locators and actions of the app page. */
export class AppPage {
  readonly heading: Locator;
  readonly table: Locator;
  readonly caption: Locator;
  readonly rows: Locator;
  readonly pager: Locator;
  readonly first: Locator;
  readonly previous: Locator;
  readonly next: Locator;
  readonly last: Locator;
  readonly goTo: Locator;
  readonly go: Locator;
  readonly language: Locator;
  readonly chips: Locator;
  readonly feedSelect: Locator;
  readonly trending: Locator;
  readonly polls: Locator;
  readonly search: Locator;
  readonly sort: Locator;
  readonly retry: Locator;
  readonly skeletons: Locator;
  readonly theme: Locator;
  readonly updated: Locator;
  readonly savedChip: Locator;

  constructor(readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
    this.table = page.getByRole('table');
    this.caption = page.locator('#story-table-caption');
    this.rows = this.table.locator('tbody tr.row');
    this.pager = page.getByRole('navigation', { name: 'Pages' });
    this.first = this.pager.getByRole('button', { name: 'First', exact: true });
    this.previous = this.pager.getByRole('button', { name: 'Previous', exact: true });
    this.next = this.pager.getByRole('button', { name: 'Next', exact: true });
    this.last = this.pager.getByRole('button', { name: 'Last', exact: true });
    this.goTo = this.pager.getByRole('spinbutton', { name: 'Go to page' });
    this.go = this.pager.getByRole('button', { name: 'Go', exact: true });
    this.language = page.getByRole('combobox', { name: 'Language' });
    this.chips = page.getByRole('radiogroup', { name: 'Filter stories' });
    this.feedSelect = page.getByRole('combobox', { name: 'Filter stories' });
    this.trending = page.getByRole('button', { name: 'Trending' });
    this.polls = page.getByRole('button', { name: 'Polls' });
    this.search = page.getByRole('searchbox', { name: 'Search' });
    this.sort = page.getByRole('combobox', { name: 'Sort by' });
    this.retry = page.getByRole('button', { name: 'Retry' });
    this.theme = page.getByRole('button', { name: 'Dark theme' });
    this.updated = page.locator('header .updated');
    this.skeletons = page.locator('app-story-table-skeleton');
    this.savedChip = this.chips.getByRole('radio', { name: /^(Saved|Guardados)/ });
  }

  /** Finds the button of a numbered page. */
  pageButton(page: number): Locator {
    return this.pager.getByRole('button', { name: `Page ${page}`, exact: true });
  }

  /** Finds a feed chip by its visible name. */
  chip(name: string): Locator {
    return this.chips.getByRole('radio', { name, exact: true });
  }

  /** Finds the bookmark button of the row at an index. */
  bookmark(index: number): Locator {
    return this.rows.nth(index).locator('button.bookmark');
  }

  /** Picks an option of the sort select, by its visible name. */
  async chooseSort(name: string): Promise<void> {
    await this.sort.click();
    await this.page.getByRole('option', { name, exact: true }).click();
    await expect(this.page.locator('.select-panel')).toHaveCount(0);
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
