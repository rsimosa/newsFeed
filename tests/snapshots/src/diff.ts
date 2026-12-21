import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import { PNG } from 'pngjs';

/** The pixelmatch color distance, from 0 to 1, below which two pixels count as equal. */
export const PIXEL_THRESHOLD = 0.1;

/** The share of pixels that may differ before a picture counts as changed. */
export const CHANGED_PIXEL_RATIO = 0.001;

/** The result of one comparison. */
export interface DiffResult {
  id: string;
  status: 'changed' | 'unchanged';
  /** The number of differing pixels, or -1 when there is no committed picture or the size differs. */
  pixels: number;
}

/**
 * Compares a new picture with the committed one. A changed pair gets a diff picture in the new directory.
 * @param id The capture id.
 * @param committedDirectory The directory of the committed pictures.
 * @param newDirectory The directory of the new pictures.
 */
export function compare(id: string, committedDirectory: string, newDirectory: string): DiffResult {
  const committedPath = join(committedDirectory, `${id}.png`);
  if (!existsSync(committedPath)) {
    return { id, status: 'changed', pixels: -1 };
  }
  const committed = PNG.sync.read(readFileSync(committedPath));
  const current = PNG.sync.read(readFileSync(join(newDirectory, `${id}.png`)));
  if (committed.width !== current.width || committed.height !== current.height) {
    return { id, status: 'changed', pixels: -1 };
  }
  const output = new PNG({ width: committed.width, height: committed.height });
  const pixels = pixelmatch(
    committed.data,
    current.data,
    output.data,
    committed.width,
    committed.height,
    {
      threshold: PIXEL_THRESHOLD,
    },
  );
  if (pixels / (committed.width * committed.height) <= CHANGED_PIXEL_RATIO) {
    return { id, status: 'unchanged', pixels };
  }
  writeFileSync(join(newDirectory, `${id}.diff.png`), PNG.sync.write(output));
  return { id, status: 'changed', pixels };
}

/** Formats the results as a Markdown table. */
export function reportTable(results: readonly DiffResult[]): string {
  const rows = results.map((result) => `| ${result.id} | ${result.status} | ${result.pixels} |`);
  return ['| Picture | Status | Pixels |', '| --- | --- | --- |', ...rows].join('\n');
}
