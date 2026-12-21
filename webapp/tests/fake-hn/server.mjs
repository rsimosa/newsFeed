import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const BASE_TIME = 1_765_000_000;
const STEP_SECONDS = 600;
const FIRST_ID = 43_000_000;
const DEFAULT_COUNT = 45;
const NO_URL_EVERY = 7;
const TEXT_EVERY = 5;
const BEST_COUNT = 20;
const MAX_KIDS = 5;
const COMMENT_FIRST_ID = { story: 47_000_000, ask: 48_000_000, show: 49_000_000 };
const COMMENT_STEP_SECONDS = 60;
const EXTRA_COUNT = { ask: 12, show: 12, job: 6 };
const EXTRA_FIRST_ID = { ask: 44_000_000, show: 45_000_000, job: 46_000_000 };
const LIST_PATHS = {
  '/v0/topstories.json': 'top',
  '/v0/newstories.json': 'new',
  '/v0/beststories.json': 'best',
  '/v0/askstories.json': 'ask',
  '/v0/showstories.json': 'show',
  '/v0/jobstories.json': 'job',
};
const UPDATES_PATH = '/v0/updates.json';
const LEADS = [
  'Show HN',
  'Ask HN',
  'Launch',
  'Notes on',
  'Why we use',
  'A tour of',
  'Fast',
  'Small',
];
const ROTATING_TOPICS = [
  'Kubernetes',
  'Postgres',
  'Angular',
  'Linux',
  'Python',
  'Docker',
  'Haskell',
];
const COMMON_TOPIC = 'Rust';
const AUTHORS = ['ada', 'grace', 'linus', 'dennis', 'ken', 'barbara'];
const POLL_FIRST_ID = 50_000_000;
const POLL_OPTION_FIRST_ID = 51_000_000;
const POLL_OPTION_VOTES = [
  [40, 25, 10],
  [0, 0, 0],
];
const USER_PATH = /^\/v0\/user\/([^/]+)\.json$/;
const USER_FIRST_CREATED = 1_200_000_000;
const USER_CREATED_STEP_SECONDS = 31_536_000;
const USER_KARMA_STEP = 137;

/**
 * Builds the seeded stories, newest first. Every second story has the title word "Rust".
 * Every seventh story has no url. Every fifth story has text. The result depends only on the arguments.
 * @param {number} seed A whole number that shifts ids, topics, and authors.
 * @param {number} count How many stories to build.
 * @returns {object[]} Items shaped like the Hacker News API.
 */
export function buildStories(seed = 1, count = DEFAULT_COUNT) {
  const stories = [];
  for (let index = 0; index < count; index++) {
    const id = FIRST_ID + seed * 1000 - index;
    const topic =
      index % 2 === 0 ? COMMON_TOPIC : ROTATING_TOPICS[(index + seed) % ROTATING_TOPICS.length];
    const lead = LEADS[(index + seed) % LEADS.length];
    const story = {
      id,
      type: 'story',
      by: AUTHORS[(index + seed) % AUTHORS.length],
      time: BASE_TIME + seed * 100 - index * STEP_SECONDS,
      title: `${lead} ${topic} story ${index + 1}`,
      score: 10 + ((index * 7 + seed) % 90),
      descendants: (index * 3 + seed) % 40,
    };
    if (index % NO_URL_EVERY !== NO_URL_EVERY - 4) {
      story.url = `https://example.com/${topic.toLowerCase()}/${id}`;
    }
    if (index % TEXT_EVERY === 0) {
      story.text = `<p>Notes for story ${index + 1}.</p>`;
    }
    addKids(story, COMMENT_FIRST_ID.story + seed * 1000 + index * 10);
    stories.push(story);
  }
  return stories;
}

/**
 * Gives a story the ids of its first comments. A story with no comments gets no kids.
 * @param {object} item The story to change.
 * @param {number} firstKidId The id of the first comment.
 */
function addKids(item, firstKidId) {
  const count = Math.min(item.descendants ?? 0, MAX_KIDS);
  if (count > 0) {
    item.kids = Array.from({ length: count }, (_, position) => firstKidId + position);
  }
}

/**
 * Builds the comments that the kids of the parents name. The second comment of a story whose id
 * divides by 4 is deleted. The first comment of a story whose id leaves 1 when divided by 4 is dead.
 * The text is HTML.
 * @param {object[]} parents Items with kids.
 * @returns {object[]} Items shaped like the Hacker News API.
 */
export function buildComments(parents) {
  return parents.flatMap((parent) =>
    (parent.kids ?? []).map((id, position) => {
      const comment = {
        id,
        type: 'comment',
        by: AUTHORS[(id + position) % AUTHORS.length],
        time: parent.time + COMMENT_STEP_SECONDS * (position + 1),
        parent: parent.id,
      };
      if (position === 1 && parent.id % 4 === 0) {
        return { ...comment, deleted: true };
      }
      comment.text = `<p>Comment ${position + 1} of story ${parent.id}.</p>`;
      if (position === 0 && parent.id % 4 === 1) {
        comment.dead = true;
      }
      return comment;
    }),
  );
}

/**
 * Builds the seeded ask, show and job items. Ask and show items have text and kids. Ask items have no
 * url. Show and job items have a url.
 * @param {number} seed A whole number that shifts the ids.
 * @returns {{ask: object[], show: object[], job: object[]}} Items shaped like the Hacker News API.
 */
export function buildExtras(seed = 1) {
  const build = (kind, make) =>
    Array.from({ length: EXTRA_COUNT[kind] }, (_, index) => {
      const id = EXTRA_FIRST_ID[kind] + seed * 1000 - index;
      const item = {
        id,
        by: AUTHORS[(index + seed) % AUTHORS.length],
        time: BASE_TIME + seed * 100 - index * STEP_SECONDS * 2,
        ...make(index, id),
      };
      if (kind !== 'job') {
        addKids(item, COMMENT_FIRST_ID[kind] + seed * 1000 + index * 10);
      }
      return item;
    });
  return {
    ask: build('ask', (index) => ({
      type: 'story',
      title: `Ask HN: How do you handle topic ${index + 1}?`,
      text: `<p>Question ${index + 1} for the readers.</p>`,
      score: 5 + ((index * 11) % 60),
      descendants: (index * 5) % 50,
    })),
    show: build('show', (index, id) => ({
      type: 'story',
      title: `Show HN: Project ${index + 1}`,
      url: `https://example.org/show/${id}`,
      text: `<p>About project ${index + 1}.</p>`,
      score: 8 + ((index * 13) % 80),
      descendants: (index * 2) % 20,
    })),
    job: build('job', (index, id) => ({
      type: 'job',
      title: `Company ${index + 1} is hiring an engineer`,
      url: `https://jobs.example.net/${id}`,
      score: 1,
    })),
  };
}

/**
 * Builds two poll items and their pollopt items. The first poll has votes on its three options. The
 * second poll has three options with 0 votes. Only the top list names these polls.
 * @param {number} seed A whole number that shifts the ids.
 * @returns {object[]} The polls first, then the options, shaped like the Hacker News API.
 */
export function buildPolls(seed = 1) {
  const polls = [];
  const options = [];
  POLL_OPTION_VOTES.forEach((votes, index) => {
    const id = POLL_FIRST_ID + seed * 1000 + index;
    const by = AUTHORS[(index + seed) % AUTHORS.length];
    const time = BASE_TIME + seed * 100 - index * STEP_SECONDS * 3;
    const parts = votes.map(
      (_, position) => POLL_OPTION_FIRST_ID + seed * 1000 + index * 10 + position,
    );
    polls.push({
      id,
      type: 'poll',
      by,
      time,
      title: `Poll ${index + 1}: which language do you use?`,
      text: `<p>Poll ${index + 1} for the readers.</p>`,
      score: votes.reduce((sum, count) => sum + count, 0),
      descendants: 0,
      parts,
    });
    parts.forEach((partId, position) => {
      options.push({
        id: partId,
        type: 'pollopt',
        by,
        time: time + position,
        poll: id,
        text: `Option ${position + 1} of poll ${index + 1}`,
        score: votes[position],
      });
    });
  });
  return [...polls, ...options];
}

/**
 * Builds one user for each author of the items. The values depend only on the items. The submitted
 * ids are the ids of the items of the user, newest first.
 * @param {object[]} items Items shaped like the Hacker News API.
 * @returns {Map<string, object>} The users by id, shaped like the Hacker News API.
 */
export function buildUsers(items) {
  const names = [...new Set(items.map((item) => item.by))].sort();
  return new Map(
    names.map((name, index) => {
      const submitted = items
        .filter((item) => item.by === name)
        .sort((a, b) => b.time - a.time || b.id - a.id)
        .map((item) => item.id);
      return [
        name,
        {
          id: name,
          created: USER_FIRST_CREATED + index * USER_CREATED_STEP_SECONDS,
          karma: (index + 1) * USER_KARMA_STEP,
          about: `About ${name}. Home page: https://example.com/${name}`,
          submitted,
        },
      ];
    }),
  );
}

function byScoreDescending(stories) {
  return [...stories].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
}

function byCommentsDescending(stories) {
  return [...stories].sort((a, b) => (b.descendants ?? 0) - (a.descendants ?? 0));
}

function byTimeDescending(stories) {
  return [...stories].sort((a, b) => b.time - a.time);
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Creates the fake server. Call listen on the result.
 * @param {{seed?: number, count?: number}} [options] The default story set.
 * @returns {import('node:http').Server} The server.
 */
export function createFakeHn({ seed = 1, count = DEFAULT_COUNT } = {}) {
  let stories = buildStories(seed, count);
  let extras = buildExtras(seed);
  let comments = buildComments([...stories, ...extras.ask, ...extras.show]);
  let polls = buildPolls(seed);
  let pollsInTop = true;
  let updatedIds = [];
  let failingItems = new Map();
  let delayMs = 0;
  let failStatus = null;
  let counters = {};

  function reset() {
    stories = buildStories(seed, count);
    extras = buildExtras(seed);
    comments = buildComments([...stories, ...extras.ask, ...extras.show]);
    polls = buildPolls(seed);
    pollsInTop = true;
    updatedIds = [];
    failingItems = new Map();
    delayMs = 0;
    failStatus = null;
    counters = {};
  }

  function send(response, status, body, headers = {}) {
    response.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-cache',
      'Access-Control-Allow-Origin': '*',
      ...headers,
    });
    response.end(body);
  }

  /** The polls that the top list names: the seeded polls, until a test replaces the stories. */
  function topPolls() {
    if (!pollsInTop) {
      return [];
    }
    return polls.filter((item) => item.type === 'poll');
  }

  function listFor(feed) {
    if (feed === 'top') {
      return byScoreDescending([...stories, ...topPolls()]);
    }
    if (feed === 'new') {
      return byTimeDescending(stories);
    }
    if (feed === 'best') {
      return byCommentsDescending(stories).slice(0, BEST_COUNT);
    }
    return extras[feed];
  }

  function allItems() {
    return [...stories, ...extras.ask, ...extras.show, ...extras.job, ...comments, ...polls];
  }

  function findItem(id) {
    return allItems().find((item) => item.id === id);
  }

  async function handleApi(request, response, path) {
    counters[path] = (counters[path] ?? 0) + 1;
    if (delayMs > 0) {
      await sleep(delayMs);
    }
    if (failStatus !== null) {
      send(response, failStatus, JSON.stringify({ error: 'fake failure' }));
      return;
    }
    if (path === UPDATES_PATH) {
      send(response, 200, JSON.stringify({ items: updatedIds, profiles: [] }));
      return;
    }
    const feed = LIST_PATHS[path];
    if (feed !== undefined) {
      send(response, 200, JSON.stringify(listFor(feed).map((story) => story.id)));
      return;
    }
    const match = /^\/v0\/item\/(\d+)\.json$/.exec(path);
    if (match) {
      const id = Number(match[1]);
      if (failingItems.has(id)) {
        send(response, failingItems.get(id), JSON.stringify({ error: 'fake item failure' }));
        return;
      }
      send(response, 200, JSON.stringify(findItem(id) ?? null));
      return;
    }
    const user = USER_PATH.exec(path);
    if (user) {
      send(
        response,
        200,
        JSON.stringify(buildUsers(allItems()).get(decodeURIComponent(user[1])) ?? null),
      );
      return;
    }
    send(response, 404, JSON.stringify({ error: 'not found' }));
  }

  function parseJson(text) {
    if (text === '') {
      return {};
    }
    return JSON.parse(text);
  }

  async function handleControl(request, response, path) {
    if (request.method === 'GET' && path === '/__control/requests') {
      send(response, 200, JSON.stringify(counters));
      return;
    }
    if (request.method !== 'POST') {
      send(response, 405, JSON.stringify({ error: 'use POST' }));
      return;
    }
    const body = parseJson(await readBody(request));
    if (path === '/__control/reset') {
      reset();
    } else if (path === '/__control/delay') {
      delayMs = Number(body.ms) || 0;
    } else if (path === '/__control/fail') {
      failStatus = body.status ?? null;
    } else if (path === '/__control/fail-items') {
      failingItems = new Map((body.ids ?? []).map((id) => [id, body.status ?? 500]));
    } else if (path === '/__control/updates') {
      updatedIds = body.items ?? [];
    } else if (path === '/__control/stories') {
      const items = Array.isArray(body) ? body : buildStories(body.seed, body.count);
      stories = items.map((item) => ({ type: 'story', by: 'ada', time: BASE_TIME, ...item }));
      pollsInTop = false;
    } else {
      send(response, 404, JSON.stringify({ error: 'unknown control path' }));
      return;
    }
    send(response, 204, '');
  }

  return createServer(async (request, response) => {
    try {
      const path = new URL(request.url, 'http://fake-hn.local').pathname;
      if (path.startsWith('/__control/')) {
        await handleControl(request, response, path);
        return;
      }
      if (request.method === 'OPTIONS') {
        send(response, 200, '', { 'Access-Control-Allow-Headers': '*' });
        return;
      }
      await handleApi(request, response, path);
    } catch (error) {
      send(response, 400, JSON.stringify({ error: String(error.message) }));
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const port = Number(process.env.FAKE_HN_PORT ?? 4310);
  createFakeHn().listen(port, '127.0.0.1', () => {
    console.log(`fake-hn listening on http://127.0.0.1:${port}`);
  });
}
