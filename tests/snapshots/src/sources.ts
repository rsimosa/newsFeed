import type { PageName } from './pages.ts';

const APP = 'src/web/src/app';

function component(directory: string, name: string, extensions = ['ts']): string[] {
  return extensions.map((extension) =>
    [APP, directory, `${name}.${extension}`].filter((part) => part !== '').join('/'),
  );
}

/** The files that draw the header, the language select, the theme toggle, the search field, and the page frame. Every page has them. */
const SHELL: string[] = [
  ...component('', 'app'),
  ...component('features/stories', 'stories'),
  `${APP}/features/stories/data/updated-time.ts`,
  `${APP}/shared/format-relative-time.ts`,
  ...component('shared/theme-toggle', 'theme-toggle'),
  ...component('shared/language-switch', 'language-switch'),
  ...component('shared/search-field', 'search-field'),
  ...component('shared/select', 'select'),
  ...component('shared/segmented', 'segmented'),
  ...component('features/stories/components', 'feed-chips'),
  ...component('features/stories/components', 'sort-select'),
  `${APP}/features/stories/data/saved.store.ts`,
  `${APP}/features/stories/data/saved-list.ts`,
  `${APP}/features/stories/data/saved-view.ts`,
  `${APP}/core/theme.service.ts`,
  'src/web/src/styles.scss',
  'src/web/src/theme-tokens.scss',
  'src/web/src/index.html',
  'src/web/src/app/core/i18n/en.json',
];

const PAGER: string[] = [
  ...component('shared/pager', 'pager'),
  `${APP}/shared/pager/page-window.ts`,
];

const STORY_TABLE: string[] = [
  ...PAGER,
  ...component('features/stories/components', 'story-table'),
  ...component('features/stories/components', 'story-title'),
  ...component('features/stories/components', 'story-actions'),
  ...component('features/stories/components', 'poll-results'),
  `${APP}/features/stories/data/poll-shares.ts`,
  `${APP}/shared/format-relative-time.ts`,
];

/**
 * The files that draw each page, relative to the repository root. This map is the one source.
 * The captures show the English text, so es.json is not listed.
 */
export const PAGE_SOURCES: Record<PageName, readonly string[]> = {
  list: [...SHELL, ...STORY_TABLE],
  'paging-busy': [...SHELL, ...STORY_TABLE],
  loading: [
    ...SHELL,
    ...component('features/stories/components', 'story-table-skeleton'),
    ...component('shared/loading-screen', 'loading-screen'),
  ],
  empty: [...SHELL, ...component('features/stories/components', 'empty-state')],
  error: [...SHELL, ...component('features/stories/components', 'error-state')],
  'comments-expanded': [
    ...SHELL,
    ...STORY_TABLE,
    ...component('features/stories/components', 'story-comments'),
    `${APP}/shared/linkify.ts`,
  ],
  'story-without-link': [...SHELL, ...STORY_TABLE],
  author: [
    ...SHELL,
    ...STORY_TABLE,
    ...component('features/authors', 'author-page'),
    ...component('features/stories/components', 'story-table-skeleton'),
    `${APP}/shared/linkify.ts`,
  ],
};

/** The files under src/web/src/app that draw no page, with the reason. */
export const UNRENDERED: Record<string, string> = {
  [`${APP}/app.config.ts`]: 'Providers only.',
  [`${APP}/app.routes.ts`]: 'Routes only.',
  [`${APP}/core/human-check/human-check.interceptor.ts`]: 'Guards the API calls. No markup.',
  [`${APP}/core/human-check/human-check.ts`]: 'Opens the session. No markup.',
  [`${APP}/core/i18n/transloco-bundled-loader.ts`]: 'Gives the bundled text files.',
  [`${APP}/core/i18n/language.service.ts`]: 'Chooses the language. The captures use English.',
  [`${APP}/core/stored-value.ts`]: 'Reads and writes localStorage.',
  [`${APP}/core/http/api-config.ts`]: 'The API address.',
  [`${APP}/core/http/api-client.ts`]: 'Shared HTTP client.',
  [`${APP}/core/http/api-error.ts`]: 'Error kinds.',
  [`${APP}/shared/toast/toast.ts`]: 'Holds the toast messages. The captures do not show a toast.',
  [`${APP}/shared/toast/toast-stack.ts`]:
    'Shows the toast messages. The captures do not show a toast.',
  [`${APP}/features/authors/data/author-query.ts`]: 'Reads and writes the URL query.',
  [`${APP}/features/authors/data/author.models.ts`]: 'Types.',
  [`${APP}/features/authors/data/author.store.ts`]: 'State, no markup.',
  [`${APP}/features/authors/data/authors-api-client.ts`]: 'HTTP client.',
  [`${APP}/features/stories/data/stories-api-client.ts`]: 'HTTP client.',
  [`${APP}/features/stories/data/stories-query.ts`]: 'Reads and writes the URL query.',
  [`${APP}/features/stories/data/stories.models.ts`]: 'Types.',
  [`${APP}/features/stories/data/stories.store.ts`]: 'State, no markup.',
  [`${APP}/testing/fake-storage.ts`]: 'Test helper.',
  [`${APP}/testing/transloco-testing.ts`]: 'Test helper.',
};
