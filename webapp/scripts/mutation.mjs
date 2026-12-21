// Runs Stryker on the files in stryker.config.mjs, or on the files given as arguments.
// Each file runs with its own spec, so a run stays short. It works on macOS, Linux and Windows.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(root);

/** Extra specs that cover a file, besides its own spec. */
const EXTRA_SPECS = {
  'src/app/core/i18n/language.service.ts': [
    'src/app/shared/language-switch/language-switch.spec.ts',
  ],
  'src/app/core/theme.service.ts': ['src/app/shared/theme-toggle/theme-toggle.spec.ts'],
};

/** Returns the specs of a file, or null when the file has no spec of its own. */
function specsFor(file) {
  const own = file.replace(/\.ts$/, '.spec.ts');
  if (!existsSync(own)) {
    return null;
  }
  return [own, ...(EXTRA_SPECS[file] ?? [])];
}

const config = readFileSync('stryker.config.mjs', 'utf8');
const listed = [...config.matchAll(/'(src\/app\/[^']*\.ts)'/g)].map((match) => match[1]);
const files = process.argv.length > 2 ? process.argv.slice(2) : listed;
const concurrency =
  process.env.MUTATION_CONCURRENCY ?? String(Math.max(1, Math.floor(cpus().length / 2)));
mkdirSync('.stryker-cache', { recursive: true });
mkdirSync('reports/mutation', { recursive: true });

let status = 0;
const totalStart = Date.now();
for (const file of files) {
  if (!file.startsWith('src/app/') || !file.endsWith('.ts') || !listed.includes(file)) {
    continue;
  }
  if (!existsSync(file)) {
    console.log(`mutation: skip ${file} (file does not exist)`);
    continue;
  }
  const specs = specsFor(file);
  if (specs === null) {
    console.log(`mutation: skip ${file} (no spec)`);
    continue;
  }
  const includes = specs.map((spec) => ` --include ${spec}`).join('');
  const name = basename(file, '.ts');
  console.log(`mutation: ${file}`);
  const start = Date.now();
  const result = spawnSync(
    'pnpm',
    [
      'exec',
      'stryker',
      'run',
      '--mutate',
      file,
      '--commandRunner.command',
      `"pnpm exec ng test --watch=false${includes}"`,
      '--incrementalFile',
      `.stryker-cache/${name}.json`,
      '--concurrency',
      concurrency,
    ],
    { stdio: 'inherit', shell: true },
  );
  if (result.status !== 0) {
    status = 1;
  }
  if (existsSync('reports/mutation/index.html')) {
    copyFileSync('reports/mutation/index.html', `reports/mutation/${name}.html`);
  }
  console.log(`mutation: ${file} took ${Math.round((Date.now() - start) / 1000)} s`);
}
console.log(`mutation: total ${Math.round((Date.now() - totalStart) / 1000)} s`);
process.exit(status);
