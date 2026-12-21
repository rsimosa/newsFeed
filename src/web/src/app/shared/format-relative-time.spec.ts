import { formatRelativeTime } from './format-relative-time';

const NOW = new Date('2026-12-16T12:00:00Z');
const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000).toISOString();

describe('formatRelativeTime', () => {
  it.each([
    ['seconds under a minute', 30, 'en', '30 sec. ago'],
    ['minutes under an hour', 12 * 60 + 40, 'en', '12 min. ago'],
    ['hours under a day', 3 * 3600, 'en', '3 hr. ago'],
    ['days from one day', 2 * 86400, 'en', '2 days ago'],
    ['seconds at 59 seconds', 59, 'en', '59 sec. ago'],
    ['minutes at 60 seconds', 60, 'en', '1 min. ago'],
    ['hours at 3600 seconds', 3600, 'en', '1 hr. ago'],
    ['days at 86400 seconds', 86400, 'en', '1 day ago'],
    ['Spanish text for the es locale', 2 * 3600, 'es', 'hace 2 h'],
    ['a future time', -5 * 60, 'en', 'in 5 min.'],
  ])('writes %s', (_name, seconds, locale, expected) => {
    expect(formatRelativeTime(ago(seconds), locale, NOW)).toBe(expected);
  });

  it('creates one formatter for each locale', () => {
    const create = vi.spyOn(Intl, 'RelativeTimeFormat');
    formatRelativeTime(ago(30), 'fr', NOW);
    formatRelativeTime(ago(90), 'fr', NOW);
    expect(create).toHaveBeenCalledTimes(1);
    create.mockRestore();
  });
});
