import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Hashes source files. The input is each path and the content, in sorted path order.
 * Line endings do not change the hash.
 * @param root The directory that the paths are relative to.
 * @param files The paths, relative to root, with forward slashes.
 * @returns The sha256 hash as hex.
 */
export function hashSources(root: string, files: readonly string[]): string {
  const hash = createHash('sha256');
  for (const file of [...new Set(files)].sort()) {
    const content = readFileSync(join(root, file), 'utf8').replaceAll('\r\n', '\n');
    hash.update(`${file}\0${content}\0`);
  }
  return hash.digest('hex');
}
