import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { PAGES } from './pages.ts';
import { PAGE_SOURCES, UNRENDERED } from './sources.ts';

const ROOT = resolve(import.meta.dirname, '../../../..');
const APP = 'webapp/src/app';

function appFiles(directory: string): string[] {
  return readdirSync(join(ROOT, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) {
      return appFiles(path);
    }
    if (/\.(ts|html|css)$/.test(entry.name) && !/\.(spec|d)\.ts$/.test(entry.name)) {
      return [path];
    }
    return [];
  });
}

test('Every page has a source map', () => {
  assert.deepEqual(Object.keys(PAGE_SOURCES).sort(), PAGES.map((page) => page.name).sort());
});

test('Every listed file exists', () => {
  const listed = [...Object.values(PAGE_SOURCES).flat(), ...Object.keys(UNRENDERED)];
  const missing = listed.filter((file) => !existsSync(join(ROOT, file)));
  assert.deepEqual(missing, []);
});

test('Every app file is in a page map or in the unrendered list', () => {
  const covered = new Set([...Object.values(PAGE_SOURCES).flat(), ...Object.keys(UNRENDERED)]);
  const uncovered = appFiles(APP).filter((file) => !covered.has(file));
  assert.deepEqual(uncovered, []);
});

test('No file is both drawn and unrendered', () => {
  const drawn = new Set(Object.values(PAGE_SOURCES).flat());
  assert.deepEqual(
    Object.keys(UNRENDERED).filter((file) => drawn.has(file)),
    [],
  );
});
