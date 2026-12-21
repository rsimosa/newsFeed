import { test as base, expect } from '@playwright/test';
import { watchCsp } from './csp.js';

const fakePort = Number(process.env.FAKE_HN_PORT ?? 4310);
const fakeBase = `http://127.0.0.1:${fakePort}`;

/** A client for the control endpoints of the fake Hacker News server. */
export class FakeHn {
  /** Restores the seeded stories, clears the delay and the failure, and zeroes the counters. */
  async reset(): Promise<void> {
    const response = await fetch(`${fakeBase}/__control/reset`, { method: 'POST' });
    expect(response.ok, 'the fake server resets').toBe(true);
  }

  /** Makes every answer wait the given number of milliseconds. Zero clears it. */
  async delay(ms: number): Promise<void> {
    const response = await fetch(`${fakeBase}/__control/delay`, {
      method: 'POST',
      body: JSON.stringify({ ms }),
    });
    expect(response.ok, 'the fake server accepts the delay').toBe(true);
  }

  /** Makes every answer use the given status. Null clears it. */
  async fail(status: number | null): Promise<void> {
    const response = await fetch(`${fakeBase}/__control/fail`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    expect(response.ok, 'the fake server accepts the failure').toBe(true);
  }

  /** Reads the request counters for each path. */
  async requests(): Promise<Record<string, number>> {
    return (await (await fetch(`${fakeBase}/__control/requests`)).json()) as Record<string, number>;
  }
}

/**
 * The test with two additions. The fake server resets before each test. A Content Security Policy
 * violation, as a console message or as a securitypolicyviolation event, fails the test.
 */
export const test = base.extend<{ fakeHn: FakeHn }>({
  fakeHn: async ({}, use) => {
    const fakeHn = new FakeHn();
    await fakeHn.reset();
    await use(fakeHn);
  },
  page: async ({ page, fakeHn }, use) => {
    void fakeHn;
    const violations = await watchCsp(page);
    await use(page);
    expect(violations, 'Content Security Policy violations').toEqual([]);
  },
});

export { expect };
