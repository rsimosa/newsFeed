import { readdirSync, readFileSync } from 'node:fs';
import en from './en.json';
import es from './es.json';

function flatten(tree: object, prefix = ''): Map<string, string> {
  const result = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    if (typeof value === 'object' && value !== null) {
      flatten(value, prefix + key + '.').forEach((text, path) => result.set(path, text));
    } else {
      result.set(prefix + key, String(value));
    }
  }
  return result;
}

function placeholders(text: string): string[] {
  return (text.match(/{{\s*\w+\s*}}/g) ?? []).sort();
}

const SOURCE_DIR = 'src/app';
const KEY_CALLS = [
  /\b(?:translateSignal|translate|selectTranslate)\(\s*'([^']+)'/g,
  /'([^']+)'\s*\|\s*transloco\b/g,
];
const NAMESPACE_LITERAL = (namespaces: string[]) =>
  new RegExp(`'((?:${namespaces.join('|')})\\.[A-Za-z.]+)'`, 'g');

function sourceFiles(): string[] {
  return readdirSync(SOURCE_DIR, { recursive: true })
    .filter((path) => path.endsWith('.ts') && !path.endsWith('.spec.ts'))
    .map((path) => `${SOURCE_DIR}/${path}`);
}

function keysUsedInCode(namespaces: string[]): Set<string> {
  const used = new Set<string>();
  for (const path of sourceFiles()) {
    const text = readFileSync(path, 'utf8');
    for (const pattern of [...KEY_CALLS, NAMESPACE_LITERAL(namespaces)]) {
      for (const match of text.matchAll(pattern)) {
        used.add(match[1]);
      }
    }
  }
  return used;
}

describe('translation files', () => {
  const english = flatten(en);
  const spanish = flatten(es);

  it('has no key in English that Spanish lacks', () => {
    expect([...english.keys()].filter((key) => !spanish.has(key))).toEqual([]);
  });

  it('has no key in Spanish that English lacks', () => {
    expect([...spanish.keys()].filter((key) => !english.has(key))).toEqual([]);
  });

  it('keeps the same placeholders in every key', () => {
    for (const [key, text] of english) {
      expect(placeholders(spanish.get(key) ?? ''), key).toEqual(placeholders(text));
    }
  });

  it('has every key that the code uses', () => {
    const used = keysUsedInCode(Object.keys(en));
    expect(used.size).toBeGreaterThan(0);
    expect([...used].filter((key) => !english.has(key))).toEqual([]);
  });

  it('has no empty text', () => {
    for (const [key, text] of [...english, ...spanish]) {
      expect(text.trim(), key).not.toBe('');
    }
  });
});
