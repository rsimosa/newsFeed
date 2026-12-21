import { test as base, expect } from '@playwright/test';
import { watchCsp } from './csp.js';

/**
 * The test with one addition. A Content Security Policy violation, as a console message or as a
 * securitypolicyviolation event, fails the test.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const violations = await watchCsp(page);
    await use(page);
    expect(violations, 'Content Security Policy violations').toEqual([]);
  },
});

export { expect };
