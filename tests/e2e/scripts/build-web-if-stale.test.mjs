import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildIsStale } from './build-web-if-stale.mjs';

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'web-build-'));
  const source = join(root, 'src');
  mkdirSync(join(source, 'app'), { recursive: true });
  writeFileSync(join(source, 'app', 'app.ts'), 'a');
  return { source, built: join(root, 'index.html') };
}

function touch(path, seconds) {
  utimesSync(path, seconds, seconds);
}

test('a missing build is stale', () => {
  const { source, built } = setup();
  assert.equal(buildIsStale(source, built), true);
});

test('a build newer than every source is fresh', () => {
  const { source, built } = setup();
  touch(join(source, 'app', 'app.ts'), 1000);
  writeFileSync(built, 'b');
  touch(built, 2000);
  assert.equal(buildIsStale(source, built), false);
});

test('a source file newer than the build makes it stale', () => {
  const { source, built } = setup();
  writeFileSync(built, 'b');
  touch(built, 1000);
  touch(join(source, 'app', 'app.ts'), 2000);
  assert.equal(buildIsStale(source, built), true);
});
