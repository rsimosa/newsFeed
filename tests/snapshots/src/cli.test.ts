import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseArgs } from './cli.ts';

test('Each option gives its mode', () => {
  assert.equal(parseArgs(['--check']), 'check');
  assert.equal(parseArgs(['--stale']), 'stale');
  assert.equal(parseArgs(['--diff']), 'diff');
  assert.equal(parseArgs(['--all']), 'all');
});

test('A bare double dash from the package manager is ignored', () => {
  assert.equal(parseArgs(['--', '--check']), 'check');
});

test('No option throws', () => {
  assert.throws(() => parseArgs([]), /Use one option/);
});

test('Two options throw', () => {
  assert.throws(() => parseArgs(['--check', '--diff']), /Use one option/);
});

test('An unknown option throws', () => {
  assert.throws(() => parseArgs(['--fix']));
});
