import { test as base, expect } from '@playwright/test';
import { watchCsp } from '../csp.js';

/** The test with one addition: a Content Security Policy violation fails the test. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const violations = await watchCsp(page);
    await use(page);
    expect(violations, 'Content Security Policy violations').toEqual([]);
  },
});

export { expect };
