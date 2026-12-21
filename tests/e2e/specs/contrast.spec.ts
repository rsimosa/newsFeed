import { expect, test } from '../fixtures.js';
import { AppPage, THEME_KEY } from '../app-page.js';
import type { Page } from '@playwright/test';
import { blend, parse, wcagContrast } from 'culori';

const MIN_TEXT_RATIO = 4.5;

const CHECKED = [
  { name: 'the saved count', selector: '.segmented-count' },
  { name: 'the language value', selector: 'app-language-switch .mat-mdc-select-min-line' },
  { name: 'the sort value', selector: 'app-sort-select .mat-mdc-select-min-line' },
  {
    name: 'a selected toggle',
    selector: 'mat-button-toggle.mat-button-toggle-checked .mat-button-toggle-label-content',
  },
  {
    name: 'a toggle that is not selected',
    selector:
      'mat-button-toggle:not(.mat-button-toggle-checked, .mat-button-toggle-disabled) .mat-button-toggle-label-content',
  },
];

/** Reads the text color and the background layers of an element, from the top layer to the root. */
async function colorsOf(page: Page, selector: string) {
  return page.evaluate((query) => {
    const element = document.querySelector(query) as HTMLElement | null;
    if (element === null) {
      return undefined;
    }
    const layers: string[] = [];
    for (let node: HTMLElement | null = element; node !== null; node = node.parentElement) {
      layers.push(getComputedStyle(node).backgroundColor);
    }
    return { text: getComputedStyle(element).color, layers };
  }, selector);
}

/** Measures the contrast of the text of an element against the layers behind it. Axe cannot decide these cases. */
async function contrastOf(page: Page, selector: string): Promise<number> {
  const colors = await colorsOf(page, selector);
  if (colors === undefined) {
    return -1;
  }
  const layers = colors.layers
    .map((layer) => parse(layer)!)
    .filter((layer) => (layer.alpha ?? 1) > 0);
  const opaque = layers.findIndex((layer) => (layer.alpha ?? 1) >= 1);
  const behind = layers.slice(0, opaque === -1 ? undefined : opaque + 1).reverse();
  const background = blend([parse('white')!, ...behind]);
  const text = blend([background, parse(colors.text)!]);
  return wcagContrast(text, background);
}

for (const theme of ['light', 'dark']) {
  test(`Text that axe cannot measure has enough contrast in the ${theme} theme @e2e`, async ({
    page,
  }) => {
    await page.addInitScript(
      ([key, value]) => localStorage.setItem(key, value),
      [THEME_KEY, theme],
    );
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const app = new AppPage(page);
    await app.open();
    await app.settle();
    await app.bookmark(0).click();
    await expect(app.savedChip).toBeEnabled();

    const ratios: Record<string, number> = {};
    for (const { name, selector } of CHECKED) {
      ratios[name] = await contrastOf(page, selector);
    }

    const failing = Object.entries(ratios).filter(([, ratio]) => ratio < MIN_TEXT_RATIO);
    expect(failing, JSON.stringify(ratios)).toEqual([]);
  });
}
