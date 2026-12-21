/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'command',
  commandRunner: { command: 'pnpm -s test:unit --watch=false' },
  mutate: [
    'src/app/core/i18n/language.service.ts',
    'src/app/core/theme.service.ts',
    'src/app/core/stored-value.ts',
    'src/app/features/authors/data/author-query.ts',
    'src/app/features/authors/data/author.store.ts',
    'src/app/features/authors/data/authors-api-client.ts',
    'src/app/features/stories/data/poll-shares.ts',
  ],
  thresholds: { high: 90, low: 80, break: 60 },
  incremental: true,
  incrementalFile: '.stryker-cache/incremental.json',
  reporters: ['html', 'clear-text'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  concurrency: 2,
  timeoutMS: 60000,
  timeoutFactor: 3,
  ignorePatterns: ['.angular', 'dist', '.stryker-cache', 'reports'],
};
