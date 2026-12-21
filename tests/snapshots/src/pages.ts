import type { Page } from 'playwright';

/** The width of a capture, in CSS pixels. */
export const WIDTHS = [360, 1100] as const;

/** The viewport height of every capture. */
export const VIEWPORT_HEIGHT = 800;

/** The themes of a capture. */
export const THEMES = ['light', 'dark'] as const;

/** The localStorage key of the theme. The app reads the same key. */
export const THEME_KEY = 'newsfeed.theme';

/** The width of a capture. */
export type Width = (typeof WIDTHS)[number];

/** The theme of a capture. */
export type Theme = (typeof THEMES)[number];

/** The name of a page state. */
export type PageName =
  | 'list'
  | 'paging-busy'
  | 'loading'
  | 'empty'
  | 'error'
  | 'story-without-link'
  | 'comments-expanded'
  | 'author';

/** One page state: where to go, what to set up before, and what to wait for. */
export interface PageDef {
  name: PageName;
  /** The path and query string that the browser opens. */
  route: string;
  /** Runs before the browser opens the route, for example to intercept a request. */
  prepare?: (page: Page) => Promise<void>;
  /** Resolves when the page shows the state. */
  ready: (page: Page) => Promise<void>;
}

const STORIES_API = '**/api/v1/stories**';
const STORIES_PER_PAGE = 10;
const NO_LINK_SEARCH = 'Why we use Python story 4';

/** Every page state that a capture shows. */
export const PAGES: readonly PageDef[] = [
  {
    name: 'list',
    route: '/',
    ready: async (page) => {
      await page
        .locator('app-story-table tbody tr.row')
        .nth(STORIES_PER_PAGE - 1)
        .waitFor();
    },
  },
  {
    name: 'paging-busy',
    route: '/',
    prepare: async (page) => {
      await page.route(STORIES_API, async (route) => {
        if (new URL(route.request().url()).searchParams.get('page') === '2') {
          await new Promise<void>(() => undefined);
        }
        await route.continue();
      });
    },
    ready: async (page) => {
      await page
        .locator('app-story-table tbody tr.row')
        .nth(STORIES_PER_PAGE - 1)
        .waitFor();
      await page
        .getByRole('navigation', { name: 'Pages' })
        .getByRole('button', { name: 'Next', exact: true })
        .click();
      await page.locator('app-story-table-skeleton').first().waitFor();
    },
  },
  {
    name: 'loading',
    route: '/',
    prepare: async (page) => {
      // The handler never answers, so the page stays in the loading state.
      await page.route(STORIES_API, () => new Promise<void>(() => undefined));
    },
    ready: async (page) => {
      await page.locator('app-story-table-skeleton').first().waitFor();
      await page.locator('app-loading-screen .shader.ready').waitFor();
    },
  },
  {
    name: 'empty',
    route: '/?search=zzzz-no-match',
    ready: async (page) => {
      await page.getByText('No stories match').waitFor();
    },
  },
  {
    name: 'error',
    route: '/',
    prepare: async (page) => {
      await page.route(STORIES_API, (route) => route.fulfill({ status: 503 }));
    },
    ready: async (page) => {
      await page.getByText('Stories are not available right now.').waitFor();
    },
  },
  {
    name: 'story-without-link',
    route: `/?search=${encodeURIComponent(NO_LINK_SEARCH)}`,
    ready: async (page) => {
      await page
        .locator('app-story-table tbody tr', { hasText: 'news.ycombinator.com' })
        .first()
        .waitFor();
    },
  },
  {
    name: 'comments-expanded',
    route: '/',
    ready: async (page) => {
      await page.locator('app-story-table button.expand').first().click();
      await page.locator('app-story-comments .item').first().waitFor();
    },
  },
  {
    name: 'author',
    route: '/authors/ada',
    ready: async (page) => {
      await page.locator('app-author-page app-story-table tbody tr').first().waitFor();
    },
  },
];

/** One capture: a page state at a width in a theme. */
export interface Capture {
  /** The file name of the picture, without the extension. */
  id: string;
  page: PageDef;
  width: Width;
  theme: Theme;
}

/** Lists every capture: each page at each width in each theme. */
export function allCaptures(): Capture[] {
  return PAGES.flatMap((page) =>
    WIDTHS.flatMap((width) =>
      THEMES.map((theme) => ({ id: `${page.name}-${width}-${theme}`, page, width, theme })),
    ),
  );
}
