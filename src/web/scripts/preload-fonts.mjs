// Adds a preload link for the two body fonts to the built index.html.
// The build gives the font files a hash in the name, so the names are found after the build.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PRELOADED = ['rubik-latin-400-normal', 'plus-jakarta-sans-latin-wght-normal'];
const browser = join(import.meta.dirname, '..', 'dist', 'web', 'browser');
const indexPath = join(browser, 'index.html');

const files = readdirSync(join(browser, 'media'));
const links = PRELOADED.map((name) => {
  const file = files.find(
    (candidate) => candidate.startsWith(name) && candidate.endsWith('.woff2'),
  );
  if (file === undefined) {
    throw new Error(`No built font file starts with ${name}`);
  }
  return `<link rel="preload" href="media/${file}" as="font" type="font/woff2" crossorigin>`;
});

const html = readFileSync(indexPath, 'utf8');
writeFileSync(indexPath, html.replace('</head>', `${links.join('')}</head>`));
