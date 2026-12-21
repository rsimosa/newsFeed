import { existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function buildIsStale(sourceDirectory, builtIndex) {
  if (!existsSync(builtIndex)) {
    return true;
  }
  const builtAt = statSync(builtIndex).mtimeMs;
  return readdirSync(sourceDirectory, { recursive: true })
    .map((path) => statSync(join(sourceDirectory, path)))
    .some((stats) => stats.isFile() && stats.mtimeMs > builtAt);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const webDirectory = resolve(import.meta.dirname, '../../..');
  const builtIndex = resolve(webDirectory, 'dist/web/browser/index.html');
  if (buildIsStale(resolve(webDirectory, 'src'), builtIndex)) {
    console.log('The web build is missing or older than its sources. Building webapp.');
    execFileSync('pnpm', ['-C', webDirectory, 'build'], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
  }
}
