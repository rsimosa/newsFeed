import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { hashSources } from './hash.ts';

function directory(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), 'hash-'));
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(root, name), content);
  }
  return root;
}

test('The hash does not depend on the order of the files', () => {
  const root = directory({ 'a.css': 'a', 'b.css': 'b' });
  assert.equal(hashSources(root, ['a.css', 'b.css']), hashSources(root, ['b.css', 'a.css']));
});

test('A change of content changes the hash', () => {
  const before = hashSources(directory({ 'a.css': 'a' }), ['a.css']);
  const after = hashSources(directory({ 'a.css': 'b' }), ['a.css']);
  assert.notEqual(before, after);
});

test('The path is part of the hash', () => {
  const root = directory({ 'a.css': 'same', 'b.css': 'same' });
  assert.notEqual(hashSources(root, ['a.css']), hashSources(root, ['b.css']));
});

test('The line ending does not change the hash', () => {
  const lf = hashSources(directory({ 'a.css': 'x\ny' }), ['a.css']);
  const crlf = hashSources(directory({ 'a.css': 'x\r\ny' }), ['a.css']);
  assert.equal(lf, crlf);
});

test('A missing file throws', () => {
  assert.throws(() => hashSources(directory({}), ['missing.css']));
});
