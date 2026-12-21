import { expect, test, FAKE_POLL_IDS } from '../fixtures.js';

const OPTION_COUNT = 3;

test('A poll has three options and votes @e2e', async ({ fakeHn }) => {
  const { poll, options } = await fakeHn.poll(FAKE_POLL_IDS.withVotes);

  expect(poll.type).toBe('poll');
  expect(poll.parts).toHaveLength(OPTION_COUNT);
  expect(options.map((option) => option.type)).toEqual(['pollopt', 'pollopt', 'pollopt']);
  expect(options.every((option) => option.poll === poll.id)).toBe(true);
  expect(options.some((option) => option.score > 0)).toBe(true);
});

test('A poll with no votes has three options @e2e', async ({ fakeHn }) => {
  const { poll, options } = await fakeHn.poll(FAKE_POLL_IDS.withoutVotes);

  expect(poll.parts).toHaveLength(OPTION_COUNT);
  expect(options.map((option) => option.score)).toEqual([0, 0, 0]);
});

test('Only the top list names the polls @e2e', async ({ fakeHn }) => {
  const pollIds = Object.values(FAKE_POLL_IDS);

  const top = await fakeHn.stories('top');
  expect(top.filter((item) => pollIds.includes(item.id))).toHaveLength(pollIds.length);
  for (const list of ['new', 'best', 'ask', 'show', 'job'] as const) {
    const items = await fakeHn.stories(list);
    expect(items.some((item) => pollIds.includes(item.id))).toBe(false);
  }
});

test('A user has a profile and submitted items @e2e', async ({ fakeHn }) => {
  const user = await fakeHn.user('ada');

  expect(user?.id).toBe('ada');
  expect(user?.karma).toBeGreaterThan(0);
  expect(user?.created).toBeGreaterThan(0);
  expect(user?.submitted.length).toBeGreaterThan(0);
});

test('The user nobody is null @e2e', async ({ fakeHn }) => {
  expect(await fakeHn.user('nobody')).toBeNull();
});
