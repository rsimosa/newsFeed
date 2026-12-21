import assert from 'node:assert/strict';
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { allCaptures } from './pages.ts';
import { entryFor, readManifest, stalePages, writeManifest } from './manifest.ts';
import { PAGE_SOURCES } from './sources.ts';

const STORY_TABLE_FILE = 'src/web/src/app/features/stories/components/story-table.ts';
const SKELETON_FILE = 'src/web/src/app/features/stories/components/story-table-skeleton.ts';
const PAGER_FILE = 'src/web/src/app/shared/pager/pager.ts';
const ERROR_STATE_FILE = 'src/web/src/app/features/stories/components/error-state.ts';
const EMPTY_STATE_FILE = 'src/web/src/app/features/stories/components/empty-state.ts';

interface Fixture {
  root: string;
  screens: string;
}

function currentFixture(): Fixture {
  const root = mkdtempSync(join(tmpdir(), 'repo-'));
  const screens = join(root, 'docs/screens');
  mkdirSync(screens, { recursive: true });
  for (const file of new Set(Object.values(PAGE_SOURCES).flat())) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), `content of ${file}\n`);
  }
  const captures = allCaptures();
  for (const capture of captures) {
    writeFileSync(join(screens, `${capture.id}.png`), 'png');
  }
  writeManifest(screens, { captures: captures.map((capture) => entryFor(capture, root, 'abc')) });
  return { root, screens };
}

test('Current pictures give no stale page', () => {
  const { root, screens } = currentFixture();
  assert.deepEqual(stalePages(root, screens), []);
});

test('A change of a table file lists only the pages that show the table', () => {
  const { root, screens } = currentFixture();
  appendFileSync(join(root, STORY_TABLE_FILE), 'changed');
  assert.deepEqual(stalePages(root, screens), [
    'list',
    'paging-busy',
    'story-without-link',
    'comments-expanded',
    'author',
  ]);
});

test('A change of the pager file lists the same pages as the table', () => {
  const { root, screens } = currentFixture();
  appendFileSync(join(root, PAGER_FILE), 'changed');
  assert.deepEqual(stalePages(root, screens), [
    'list',
    'paging-busy',
    'story-without-link',
    'comments-expanded',
    'author',
  ]);
});

test('A change of the skeleton file lists only the loading page', () => {
  const { root, screens } = currentFixture();
  appendFileSync(join(root, SKELETON_FILE), 'changed');
  assert.deepEqual(stalePages(root, screens), ['loading', 'author']);
});

test('A change of the empty state file lists only the empty page', () => {
  const { root, screens } = currentFixture();
  appendFileSync(join(root, EMPTY_STATE_FILE), 'changed');
  assert.deepEqual(stalePages(root, screens), ['empty']);
});

test('A change of the error state file lists only the error page', () => {
  const { root, screens } = currentFixture();
  appendFileSync(join(root, ERROR_STATE_FILE), 'changed');
  assert.deepEqual(stalePages(root, screens), ['error']);
});

test('A change of a shared file lists every page', () => {
  const { root, screens } = currentFixture();
  appendFileSync(join(root, 'src/web/src/styles.scss'), 'changed');
  assert.equal(stalePages(root, screens).length, 8);
});

test('A missing manifest lists every page', () => {
  const { root, screens } = currentFixture();
  rmSync(join(screens, 'manifest.json'));
  assert.equal(stalePages(root, screens).length, 8);
});

test('A missing picture lists its page', () => {
  const { root, screens } = currentFixture();
  rmSync(join(screens, 'error-360-dark.png'));
  assert.deepEqual(stalePages(root, screens), ['error']);
});

test('The manifest round trip keeps the entries, sorted by id', () => {
  const { root, screens } = currentFixture();
  const manifest = readManifest(screens);
  assert.equal(manifest.captures.length, 32);
  assert.deepEqual(
    manifest.captures.map((entry) => entry.id),
    manifest.captures.map((entry) => entry.id).sort(),
  );
  assert.equal(manifest.captures[0].commit, 'abc');
  assert.equal(
    entryFor(allCaptures()[0], root, 'x').hash,
    manifest.captures.find((entry) => entry.id === allCaptures()[0].id)?.hash,
  );
});
