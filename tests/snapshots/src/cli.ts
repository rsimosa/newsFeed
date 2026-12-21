import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs as parseNodeArgs } from 'node:util';
import { captureTo, currentCommit, REPO_ROOT, SCREENS_DIRECTORY } from './capture.ts';
import { compare, reportTable } from './diff.ts';
import { entryFor, readManifest, stalePages, writeManifest } from './manifest.ts';
import { allCaptures, type Capture } from './pages.ts';

/** What the command does. */
export type Mode = 'check' | 'stale' | 'diff' | 'all';

const MODES: readonly Mode[] = ['check', 'stale', 'diff', 'all'];
const USAGE = 'Use one option: --check, --stale, --diff, or --all.';
const DIFF_DIRECTORY = resolve(import.meta.dirname, '../tmp/diff');

/**
 * Reads the command line. A bare "--" from the package manager is ignored.
 * @throws Error when the options are not exactly one mode.
 */
export function parseArgs(argv: readonly string[]): Mode {
  const { values } = parseNodeArgs({
    args: argv.filter((argument) => argument !== '--'),
    options: {
      check: { type: 'boolean' },
      stale: { type: 'boolean' },
      diff: { type: 'boolean' },
      all: { type: 'boolean' },
    },
    strict: true,
    allowPositionals: false,
  });
  const chosen = MODES.filter((mode) => values[mode] === true);
  if (chosen.length !== 1) {
    throw new Error(USAGE);
  }
  return chosen[0];
}

async function refresh(captures: readonly Capture[]): Promise<void> {
  await captureTo(captures, SCREENS_DIRECTORY);
  const manifest = readManifest(SCREENS_DIRECTORY);
  const ids = new Set(captures.map((capture) => capture.id));
  const kept = manifest.captures.filter((entry) => !ids.has(entry.id));
  const added = captures.map((capture) => {
    const entry = entryFor(capture, REPO_ROOT, 'uncommitted');
    return { ...entry, commit: currentCommit(entry.sources) };
  });
  writeManifest(SCREENS_DIRECTORY, { captures: [...kept, ...added] });
  console.log(`Captured ${captures.length} pictures.`);
}

function check(): number {
  const stale = stalePages(REPO_ROOT, SCREENS_DIRECTORY);
  if (stale.length === 0) {
    console.log('All pages are current.');
    return 0;
  }
  console.log(`Stale pages:\n${stale.map((page) => `  ${page}`).join('\n')}`);
  return 1;
}

async function stale(): Promise<void> {
  const pages = stalePages(REPO_ROOT, SCREENS_DIRECTORY);
  if (pages.length === 0) {
    console.log('All pages are current.');
    return;
  }
  await refresh(allCaptures().filter((capture) => pages.includes(capture.page.name)));
}

async function diff(): Promise<void> {
  rmSync(DIFF_DIRECTORY, { recursive: true, force: true });
  const captures = allCaptures();
  await captureTo(captures, DIFF_DIRECTORY);
  const results = captures.map((capture) => compare(capture.id, SCREENS_DIRECTORY, DIFF_DIRECTORY));
  const table = reportTable(results);
  mkdirSync(DIFF_DIRECTORY, { recursive: true });
  writeFileSync(join(DIFF_DIRECTORY, 'report.md'), `${table}\n`);
  console.log(table);
}

async function main(): Promise<number> {
  const mode = parseArgs(process.argv.slice(2));
  if (mode === 'check') {
    return check();
  }
  if (mode === 'stale') {
    await stale();
  } else if (mode === 'diff') {
    await diff();
  } else {
    await refresh(allCaptures());
  }
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(2);
    },
  );
}
