import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const BASE_TIME = 1_765_000_000;
const STEP_SECONDS = 600;
const FIRST_ID = 43_000_000;
const DEFAULT_COUNT = 45;
const NO_URL_EVERY = 7;
const TEXT_EVERY = 5;
const TOP_PATH = '/v0/topstories.json';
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
    stories.push(story);
  }
  return stories;
}

function byScoreDescending(stories) {
  return [...stories].sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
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
  let delayMs = 0;
  let failStatus = null;
  let counters = {};

  function reset() {
    stories = buildStories(seed, count);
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

  function findItem(id) {
    return stories.find((item) => item.id === id);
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
    if (path === TOP_PATH) {
      send(response, 200, JSON.stringify(byScoreDescending(stories).map((story) => story.id)));
      return;
    }
    const match = /^\/v0\/item\/(\d+)\.json$/.exec(path);
    if (match) {
      const id = Number(match[1]);
      send(response, 200, JSON.stringify(findItem(id) ?? null));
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
    } else if (path === '/__control/stories') {
      const items = Array.isArray(body) ? body : buildStories(body.seed, body.count);
      stories = items.map((item) => ({ type: 'story', by: 'ada', time: BASE_TIME, ...item }));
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
