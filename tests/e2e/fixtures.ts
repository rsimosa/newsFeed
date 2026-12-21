import { test as base, expect, type Page } from '@playwright/test';
import { watchCsp } from './csp.js';

const fakePort = Number(process.env.FAKE_HN_PORT ?? 4310);
const fakeBase = `http://127.0.0.1:${fakePort}`;

/** One story of the fake server, shaped like the Hacker News API. */
export interface FakeItem {
  id: number;
  type: string;
  title: string;
  text?: string;
  url?: string;
  by: string;
  time: number;
  score: number;
  descendants?: number;
  kids?: number[];
  deleted?: boolean;
  dead?: boolean;
  parent?: number;
  parts?: number[];
  poll?: number;
}

/** One user of the fake server, shaped like the Hacker News API. */
export interface FakeUser {
  id: string;
  created: number;
  karma: number;
  about?: string;
  submitted: number[];
}

/** One poll of the fake server with its options, in the order of the poll parts. */
export interface FakePoll {
  poll: FakeItem;
  options: FakeItem[];
}

/** The ids of the two polls of the seeded data. No list names them. */
export const FAKE_POLL_IDS = { withVotes: 50_001_000, withoutVotes: 50_001_001 };

/** The upstream lists of the fake server. */
export type FakeList = 'top' | 'new' | 'best' | 'ask' | 'show' | 'job';

/** A client for the control endpoints and the data of the fake Hacker News server. */
export class FakeHn {
  /** Restores the seeded stories, clears the delay and the failure, and zeroes the counters. */
  async reset(): Promise<void> {
    const response = await fetch(`${fakeBase}/__control/reset`, { method: 'POST' });
    expect(response.ok, 'the fake server resets').toBe(true);
  }

  /** Reads the items of one upstream list, in list order. */
  async stories(list: FakeList = 'top'): Promise<FakeItem[]> {
    const ids = (await (await fetch(`${fakeBase}/v0/${list}stories.json`)).json()) as number[];
    return Promise.all(
      ids.map(
        async (id) => (await (await fetch(`${fakeBase}/v0/item/${id}.json`)).json()) as FakeItem,
      ),
    );
  }

  /** Reads one item, a story or a comment, by its id. */
  async item(id: number): Promise<FakeItem> {
    return (await (await fetch(`${fakeBase}/v0/item/${id}.json`)).json()) as FakeItem;
  }

  /** Reads one user by name. The answer is null for a name that has no user. */
  async user(id: string): Promise<FakeUser | null> {
    return (await (await fetch(`${fakeBase}/v0/user/${id}.json`)).json()) as FakeUser | null;
  }

  /** Reads one poll and its options by the poll id. Use FAKE_POLL_IDS for the seeded polls. */
  async poll(id: number): Promise<FakePoll> {
    const poll = await this.item(id);
    const options = await Promise.all((poll.parts ?? []).map((partId) => this.item(partId)));
    return { poll, options };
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

  /** Makes the item endpoint answer with a status for the given ids only. An empty list clears it. */
  async failItems(ids: number[], status = 500): Promise<void> {
    const response = await fetch(`${fakeBase}/__control/fail-items`, {
      method: 'POST',
      body: JSON.stringify({ ids, status }),
    });
    expect(response.ok, 'the fake server accepts the failing ids').toBe(true);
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

export { expect, type Page };
