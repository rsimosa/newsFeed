import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { allCaptures, type Capture, type PageName } from './pages.ts';
import { hashSources } from './hash.ts';
import { PAGE_SOURCES } from './sources.ts';

/** The entry of one picture in manifest.json. */
export interface ManifestEntry {
  id: string;
  page: PageName;
  width: number;
  theme: string;
  route: string;
  sources: readonly string[];
  hash: string;
  /** The commit at the capture, or "uncommitted" when a source file differs from it. */
  commit: string;
}

/** The content of manifest.json. */
export interface Manifest {
  captures: ManifestEntry[];
}

/** The path of the manifest, relative to a screens directory. */
export const MANIFEST_FILE = 'manifest.json';

/** Reads the manifest. A missing file gives an empty manifest. */
export function readManifest(screensDirectory: string): Manifest {
  const path = join(screensDirectory, MANIFEST_FILE);
  if (!existsSync(path)) {
    return { captures: [] };
  }
  return JSON.parse(readFileSync(path, 'utf8')) as Manifest;
}

/** Writes the manifest, sorted by id. */
export function writeManifest(screensDirectory: string, manifest: Manifest): void {
  const captures = [...manifest.captures].sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(
    join(screensDirectory, MANIFEST_FILE),
    `${JSON.stringify({ captures }, null, 2)}\n`,
  );
}

/** Builds the entry of a capture from the current source files. */
export function entryFor(capture: Capture, root: string, commit: string): ManifestEntry {
  const sources = [...new Set(PAGE_SOURCES[capture.page.name])].sort();
  return {
    id: capture.id,
    page: capture.page.name,
    width: capture.width,
    theme: capture.theme,
    route: capture.page.route,
    sources,
    hash: hashSources(root, sources),
    commit,
  };
}

/**
 * Finds the pages whose picture is out of date. A page is stale when a capture has no entry,
 * has no picture file, or has an entry with another hash than the current source files.
 * @param root The repository root.
 * @param screensDirectory The directory of the pictures and the manifest.
 * @returns The stale page names, in page order.
 */
export function stalePages(root: string, screensDirectory: string): PageName[] {
  const manifest = readManifest(screensDirectory);
  const stale = new Set<PageName>();
  for (const capture of allCaptures()) {
    const entry = manifest.captures.find((candidate) => candidate.id === capture.id);
    const current = hashSources(root, PAGE_SOURCES[capture.page.name]);
    const missingPicture = !existsSync(join(screensDirectory, `${capture.id}.png`));
    if (entry === undefined || entry.hash !== current || missingPicture) {
      stale.add(capture.page.name);
    }
  }
  return [...stale];
}
