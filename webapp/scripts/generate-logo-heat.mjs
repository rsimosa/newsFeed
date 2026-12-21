// Draws the heatmap texture of the logo for the loading screen. Run "pnpm logo-heat" after a change of the logo.
// It needs a browser, so it uses the Chromium of the end-to-end tests (run "pnpm exec playwright install chromium" in webapp/tests/e2e).
// LOGO_PART and PADDING_PART must match src/app/shared/loading-screen/loading-screen.ts.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { phosphorLinkSimple } from '@ng-icons/phosphor-icons/regular';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const shadersDir = join(root, 'node_modules/@paper-design/shaders/dist');
const output = join(root, 'public/logo-heat.png');
const ICON_VIEWBOX = 256;
const LOGO_PART = 1 / 5;
const PICTURE_SIZE = 1000;
const HOST = 'http://shaders.test';

const size = ICON_VIEWBOX / LOGO_PART;
const min = -(size - ICON_VIEWBOX) / 2;
const svg = phosphorLinkSimple
  .replace('viewBox="0 0 256 256"', `viewBox="${min} ${min} ${size} ${size}"`)
  .replace('<svg', `<svg width="${PICTURE_SIZE}" height="${PICTURE_SIZE}"`)
  .replaceAll('currentColor', '#000');

const { chromium } = createRequire(join(root, 'tests/e2e/'))('@playwright/test');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.route(`${HOST}/**`, async (route) => {
  const path = new URL(route.request().url()).pathname;
  if (extname(path) === '.js') {
    await route.fulfill({
      body: readFileSync(join(shadersDir, path)),
      contentType: 'text/javascript',
    });
  } else {
    await route.fulfill({ body: '<!doctype html>', contentType: 'text/html' });
  }
});
await page.goto(`${HOST}/index.html`);
const base64 = await page.evaluate(
  async ({ image, host }) => {
    const { toProcessedHeatmap } = await import(`${host}/shaders/heatmap.js`);
    const { blob } = await toProcessedHeatmap(image);
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width / 2);
    canvas.height = Math.round(bitmap.height / 2);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png').split(',')[1];
  },
  { image: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`, host: HOST },
);
await browser.close();
writeFileSync(output, Buffer.from(base64, 'base64'));
