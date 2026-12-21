import { writeFileSync } from 'node:fs';
import { buildTokensCss } from './theme-tokens.ts';

writeFileSync(new URL('../src/theme-tokens.scss', import.meta.url), buildTokensCss());
