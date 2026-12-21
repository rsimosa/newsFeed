import { readFileSync } from 'node:fs';
import { parse, wcagContrast } from 'culori';
import { buildTokensCss } from '../../../../scripts/theme-tokens';

const styles = readFileSync('src/styles.scss', 'utf8');
const generated = readFileSync('src/theme-tokens.scss', 'utf8');
const tokenText = `${generated}\n${styles}`;

const TEXT_RATIO = 4.5;
const UI_RATIO = 3;

const rootBody = [...tokenText.matchAll(/:root\s*{([^}]*--color-[^}]*)}/g)]
  .map((block) => block[1])
  .join('\n');
const declarations = new Map<string, string>();
const light = new Map<string, string>();
const dark = new Map<string, string>();
const malformed: string[] = [];
let lightDarkCount = 0;

for (const match of rootBody.matchAll(/(--color-[\w-]+):\s*([^;]+);/g)) {
  declarations.set(match[1], match[2].trim());
}

function resolve(name: string, side: 'light' | 'dark'): string | undefined {
  const value = declarations.get(name);
  if (value === undefined) {
    return undefined;
  }
  if (/^#[0-9a-f]{6}$/.test(value)) {
    return value;
  }
  const alias = /^var\((--color-[\w-]+)\)$/.exec(value);
  if (alias !== null) {
    return resolve(alias[1], side);
  }
  const pair = /^light-dark\(([^)]*)\)$/.exec(value);
  const values = pair?.[1].split(',').map((item) => item.trim()) ?? [];
  if (values.length === 2 && values.every((item) => /^#[0-9a-f]{6}$/.test(item))) {
    return values[side === 'light' ? 0 : 1];
  }
  return undefined;
}

for (const [name, value] of declarations) {
  if (value.startsWith('light-dark(')) {
    lightDarkCount++;
  }
  const lightValue = resolve(name, 'light');
  const darkValue = resolve(name, 'dark');
  if (lightValue === undefined || darkValue === undefined) {
    malformed.push(name);
  } else {
    light.set(name, lightValue);
    dark.set(name, darkValue);
  }
}

const TEXT = ['--color-text', '--color-link', '--color-on-surface-variant'];
const BACKGROUNDS = ['--color-bg', '--color-surface', '--color-surface-low'];

function expectRatio(theme: Map<string, string>, a: string, b: string, minimum: number): void {
  expect(wcagContrast(parse(theme.get(a)!)!, parse(theme.get(b)!)!)).toBeGreaterThanOrEqual(
    minimum,
  );
}

describe('theme contrast', () => {
  it('reads the light-dark tokens of the root block', () => {
    expect(light.get('--color-bg')).toBe('#f7faf6');
    expect(dark.get('--color-bg')).not.toBe(light.get('--color-bg'));
  });

  it('resolves every color token to a hex value in both themes', () => {
    expect(malformed).toEqual([]);
    expect(/light-dark\(/.test(rootBody)).toBe(true);
    expect(rootBody.match(/light-dark\(/g)).toHaveLength(lightDarkCount);
  });

  for (const [name, theme] of [
    ['light', light],
    ['dark', dark],
  ] as const) {
    for (const text of TEXT) {
      for (const background of BACKGROUNDS) {
        it(`${name}: ${text} on ${background} is at least ${TEXT_RATIO}:1`, () => {
          expectRatio(theme, text, background, TEXT_RATIO);
        });
      }
    }

    it(`${name}: the focus ring is at least ${UI_RATIO}:1`, () => {
      expectRatio(theme, '--color-focus', '--color-bg', UI_RATIO);
    });
  }

  it('keeps theme-tokens.scss equal to the output of the generator', () => {
    expect(generated).toBe(buildTokensCss());
  });

  const PAIRS: [string, string, number][] = [
    ['--color-on-primary', '--color-primary', TEXT_RATIO],
    ['--color-on-primary-container', '--color-primary-container', TEXT_RATIO],
    ['--color-on-secondary-container', '--color-secondary-container', TEXT_RATIO],
    ['--color-on-surface', '--color-surface-lowest', TEXT_RATIO],
    ['--color-on-surface', '--color-surface-low', TEXT_RATIO],
    ['--color-on-surface', '--color-surface-container', TEXT_RATIO],
    ['--color-on-surface', '--color-surface-high', TEXT_RATIO],
    ['--color-on-surface-variant', '--color-surface-variant', TEXT_RATIO],
    ['--color-on-surface-variant', '--color-surface-lowest', TEXT_RATIO],
    ['--color-on-success-container', '--color-success-container', TEXT_RATIO],
    ['--color-error', '--color-surface', TEXT_RATIO],
    ['--color-secondary', '--color-surface', TEXT_RATIO],
    ['--color-outline', '--color-surface-lowest', UI_RATIO],
  ];
  for (const [name, theme] of [
    ['light', light],
    ['dark', dark],
  ] as const) {
    for (const [text, background, minimum] of PAIRS) {
      it(`${name}: ${text} on ${background} is at least ${minimum}:1`, () => {
        expectRatio(theme, text, background, minimum);
      });
    }
  }

  it('maps the Material text and outline tokens to the project colors', () => {
    expect(styles).toContain('--mat-sys-on-surface-variant: var(--color-on-surface-variant);');
    expect(styles).toContain('--mat-sys-outline: var(--color-outline);');
  });
});
