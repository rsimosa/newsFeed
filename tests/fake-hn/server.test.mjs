import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildComments,
  buildExtras,
  buildPolls,
  buildStories,
  buildUsers,
  createFakeHn,
} from './server.mjs';

const server = createFakeHn({ seed: 1, count: 45 });
let base;

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => post('/__control/reset'));

function post(path, body) {
  return fetch(base + path, { method: 'POST', body: JSON.stringify(body ?? {}) });
}

async function ids(list) {
  return (await fetch(`${base}/v0/${list}.json`)).json();
}

async function item(id) {
  return (await fetch(`${base}/v0/item/${id}.json`)).json();
}

test('buildStories is deterministic and has stories with no url', () => {
  assert.deepEqual(buildStories(3, 45), buildStories(3, 45));
  assert.notDeepEqual(buildStories(3, 45), buildStories(4, 45));
  const stories = buildStories(1, 45);
  assert.equal(stories.length, 45);
  assert.ok(stories.some((story) => story.url === undefined));
  assert.ok(stories.some((story) => story.text !== undefined));
  assert.ok(stories.filter((story) => story.title.includes('Rust')).length > 20);
  assert.equal(new Set(stories.map((story) => story.id)).size, 45);
});

test('the top list has every story and the two polls, and the items resolve', async () => {
  const listed = await ids('topstories');
  assert.equal(listed.length, 47);
  assert.equal(new Set(listed).size, 47);
  for (const id of listed) {
    assert.equal((await item(id)).id, id);
  }
});

test('buildExtras is deterministic and has text, no url, and job items', () => {
  assert.deepEqual(buildExtras(2), buildExtras(2));
  const { ask, show, job } = buildExtras(1);
  assert.equal(ask.length, 12);
  assert.equal(show.length, 12);
  assert.equal(job.length, 6);
  assert.ok(ask.every((story) => story.url === undefined && story.text !== undefined));
  assert.ok(show.every((story) => story.url !== undefined && story.text !== undefined));
  assert.ok(job.every((story) => story.type === 'job' && story.url !== undefined));
});

test('the new, best, ask, show and job lists have their sizes and items that resolve', async () => {
  const sizes = {
    newstories: 45,
    beststories: 20,
    askstories: 12,
    showstories: 12,
    jobstories: 6,
  };
  for (const [list, size] of Object.entries(sizes)) {
    const listed = await ids(list);
    assert.equal(listed.length, size, list);
    assert.equal(new Set(listed).size, size, list);
    for (const id of listed) {
      assert.equal((await item(id)).id, id, list);
    }
  }
});

test('the new list is ordered by time and the best list is a subset of the top list', async () => {
  const fresh = await Promise.all((await ids('newstories')).map(item));
  const times = fresh.map((story) => story.time);
  assert.deepEqual(
    times,
    [...times].sort((a, b) => b - a),
  );
  const topIds = new Set(await ids('topstories'));
  assert.ok((await ids('beststories')).every((id) => topIds.has(id)));
});

test('the ask, show and job items have the right types', async () => {
  const asks = await Promise.all((await ids('askstories')).map(item));
  assert.ok(asks.every((story) => story.type === 'story' && story.text && !story.url));
  const shows = await Promise.all((await ids('showstories')).map(item));
  assert.ok(shows.every((story) => story.type === 'story' && story.url));
  const jobs = await Promise.all((await ids('jobstories')).map(item));
  assert.ok(jobs.every((story) => story.type === 'job'));
});

test('no id is in two lists', async () => {
  const lists = ['topstories', 'askstories', 'showstories', 'jobstories'];
  const all = (await Promise.all(lists.map(ids))).flat();
  assert.equal(new Set(all).size, 45 + 2 + 12 + 12 + 6);
});

test('the comments of an ask story resolve', async () => {
  const asks = await Promise.all((await ids('askstories')).map(item));
  const withKids = asks.find((story) => story.kids !== undefined);
  assert.ok(withKids);
  for (const id of withKids.kids) {
    assert.equal((await item(id)).parent, withKids.id);
  }
});

test('the top list is ordered by score', async () => {
  const top = await Promise.all((await ids('topstories')).map(item));
  const scores = top.map((story) => story.score);
  assert.deepEqual(
    scores,
    [...scores].sort((a, b) => b - a),
  );
});

test('an item has the real shape', async () => {
  const [id] = await ids('topstories');
  const story = await item(id);
  assert.equal(story.id, id);
  assert.equal(story.type, 'story');
  assert.equal(typeof story.title, 'string');
  assert.equal(typeof story.by, 'string');
  assert.equal(typeof story.time, 'number');
});

test('an unknown item is null', async () => {
  const response = await fetch(`${base}/v0/item/1.json`);
  assert.equal(response.status, 200);
  assert.equal(await response.json(), null);
});

test('delay slows the answers', async () => {
  await post('/__control/delay', { ms: 150 });
  const started = Date.now();
  await fetch(`${base}/v0/topstories.json`);
  assert.ok(Date.now() - started >= 140);
});

test('fail answers with the status until it is cleared', async () => {
  await post('/__control/fail', { status: 503 });
  assert.equal((await fetch(`${base}/v0/topstories.json`)).status, 503);
  await post('/__control/fail', { status: null });
  assert.equal((await fetch(`${base}/v0/topstories.json`)).status, 200);
});

test('a story with comments has kids and a story with none has no kids', () => {
  const stories = buildStories(1, 45);
  for (const story of stories) {
    if (story.descendants === 0) {
      assert.equal(story.kids, undefined, story.title);
    } else {
      assert.equal(story.kids.length, Math.min(story.descendants, 5), story.title);
    }
  }
  assert.ok(stories.some((story) => story.descendants === 0));
  assert.ok(stories.some((story) => story.kids?.length > 3));
});

test('the kids resolve to comments with HTML text, a deleted one, and a dead one', async () => {
  const parents = buildStories(1, 45).filter((story) => story.kids !== undefined);
  const comments = buildComments(parents);
  assert.equal(
    comments.length,
    parents.reduce((sum, story) => sum + story.kids.length, 0),
  );
  assert.ok(comments.some((comment) => comment.deleted === true));
  assert.ok(comments.some((comment) => comment.dead === true));
  const [parent] = parents;
  const [first] = parent.kids;
  const fetched = await item(first);
  assert.equal(fetched.type, 'comment');
  assert.equal(fetched.parent, parent.id);
  assert.equal(typeof fetched.by, 'string');
  assert.equal(typeof fetched.time, 'number');
  assert.ok(fetched.deleted === true || fetched.text.startsWith('<p>'));
});

test('fail-items fails only the listed items until reset', async () => {
  const [story, other] = buildStories(1, 45);
  await post('/__control/fail-items', { ids: [story.id] });
  assert.equal((await fetch(`${base}/v0/item/${story.id}.json`)).status, 500);
  assert.equal((await fetch(`${base}/v0/item/${other.id}.json`)).status, 200);
  await post('/__control/fail-items', { ids: [story.id], status: 503 });
  assert.equal((await fetch(`${base}/v0/item/${story.id}.json`)).status, 503);
  await post('/__control/reset');
  assert.equal((await fetch(`${base}/v0/item/${story.id}.json`)).status, 200);
});

test('updates is empty until a test sets it and reset clears it', async () => {
  const path = '/v0/updates.json';
  assert.deepEqual(await (await fetch(base + path)).json(), { items: [], profiles: [] });
  await post('/__control/updates', { items: [7, 8] });
  assert.deepEqual(await (await fetch(base + path)).json(), { items: [7, 8], profiles: [] });
  await post('/__control/reset');
  assert.deepEqual(await (await fetch(base + path)).json(), { items: [], profiles: [] });
});

test('stories replaces the stories', async () => {
  await post('/__control/stories', [{ id: 5, title: 'Only', score: 1 }]);
  assert.deepEqual(await ids('topstories'), [5]);
  assert.equal((await item(5)).title, 'Only');
});

test('reset puts the two polls back in the top list', async () => {
  await post('/__control/stories', [{ id: 5, title: 'Only', score: 1 }]);
  await post('/__control/reset');
  assert.equal((await ids('topstories')).length, 47);
});

test('requests counts each path and reset clears the state', async () => {
  await fetch(`${base}/v0/topstories.json`);
  await fetch(`${base}/v0/topstories.json`);
  await fetch(`${base}/v0/item/1.json`);
  const counts = await (await fetch(`${base}/__control/requests`)).json();
  assert.deepEqual(counts, { '/v0/topstories.json': 2, '/v0/item/1.json': 1 });
  await post('/__control/stories', []);
  await post('/__control/fail', { status: 500 });
  await post('/__control/reset');
  assert.deepEqual(await (await fetch(`${base}/__control/requests`)).json(), {});
  assert.equal((await ids('topstories')).length, 47);
});

test('an unknown path is 404 and a bad control body is 400', async () => {
  assert.equal((await fetch(`${base}/nope`)).status, 404);
  const bad = await fetch(`${base}/__control/delay`, { method: 'POST', body: '{' });
  assert.equal(bad.status, 400);
});

test('buildPolls is deterministic and has one poll with votes and one with none', () => {
  assert.deepEqual(buildPolls(2), buildPolls(2));
  const items = buildPolls(1);
  const polls = items.filter((entry) => entry.type === 'poll');
  const options = items.filter((entry) => entry.type === 'pollopt');
  assert.equal(polls.length, 2);
  assert.equal(options.length, 6);
  assert.ok(polls.every((poll) => poll.parts.length === 3));
  assert.ok(options.every((option) => polls.some((poll) => poll.parts.includes(option.id))));
  assert.ok(polls[0].score > 0 && polls[1].score === 0);
});

test('a poll resolves with three parts and its options resolve', async () => {
  for (const poll of buildPolls(1).filter((entry) => entry.type === 'poll')) {
    const fetched = await item(poll.id);
    assert.equal(fetched.type, 'poll');
    assert.equal(fetched.parts.length, 3);
    for (const id of fetched.parts) {
      const option = await item(id);
      assert.equal(option.type, 'pollopt');
      assert.equal(option.poll, poll.id);
    }
  }
});

test('only the top list names the two polls, and it names no poll option', async () => {
  const polls = buildPolls(1);
  const pollIds = new Set(polls.filter((entry) => entry.type === 'poll').map((entry) => entry.id));
  const optionIds = new Set(
    polls.filter((entry) => entry.type === 'pollopt').map((entry) => entry.id),
  );
  const top = await ids('topstories');
  assert.equal(top.filter((id) => pollIds.has(id)).length, 2);
  assert.ok(top.every((id) => !optionIds.has(id)));
  const lists = ['newstories', 'beststories', 'askstories', 'showstories', 'jobstories'];
  const all = (await Promise.all(lists.map(ids))).flat();
  assert.ok(all.every((id) => !pollIds.has(id) && !optionIds.has(id)));
});

test('a user exists for every author with id, created, karma and submitted', async () => {
  const authors = new Set(['ada', 'grace', 'linus', 'dennis', 'ken', 'barbara']);
  for (const name of authors) {
    const user = await (await fetch(`${base}/v0/user/${name}.json`)).json();
    assert.equal(user.id, name);
    assert.equal(typeof user.created, 'number');
    assert.ok(user.karma > 0);
    assert.equal(user.about, `About ${name}. Home page: https://example.com/${name}`);
    assert.ok(user.submitted.length > 0);
    const times = (await Promise.all(user.submitted.map(item))).map((entry) => entry.time);
    assert.deepEqual(
      times,
      [...times].sort((a, b) => b - a),
    );
  }
});

test('buildUsers is deterministic and lists the items of each author newest first', () => {
  const items = [
    { id: 1, by: 'b', time: 10 },
    { id: 2, by: 'a', time: 20 },
    { id: 3, by: 'b', time: 30 },
  ];
  assert.deepEqual(buildUsers(items), buildUsers(items));
  assert.deepEqual(buildUsers(items).get('b').submitted, [3, 1]);
  assert.notEqual(buildUsers(items).get('a').created, buildUsers(items).get('b').created);
});

test('the user nobody is null and an author that a test adds has a user', async () => {
  const response = await fetch(`${base}/v0/user/nobody.json`);
  assert.equal(response.status, 200);
  assert.equal(await response.json(), null);
  await post('/__control/stories', [{ id: 5, title: 'Only', score: 1, by: 'newcomer' }]);
  assert.deepEqual((await (await fetch(`${base}/v0/user/newcomer.json`)).json()).submitted, [5]);
});
