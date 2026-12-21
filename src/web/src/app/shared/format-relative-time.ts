const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const formats = new Map<string, Intl.RelativeTimeFormat>();

function formatFor(locale: string): Intl.RelativeTimeFormat {
  let format = formats.get(locale);
  if (format === undefined) {
    format = new Intl.RelativeTimeFormat(locale, { style: 'short' });
    formats.set(locale, format);
  }
  return format;
}

/**
 * Writes the distance between a time and now as short text in a language, for example "12 min. ago".
 * It picks seconds, minutes, hours, or days, and drops the remainder. A future time reads "in 5 min.".
 */
export function formatRelativeTime(iso: string, locale: string, now: Date): string {
  const seconds = Math.trunc((new Date(iso).getTime() - now.getTime()) / 1000);
  const absolute = Math.abs(seconds);
  const format = formatFor(locale);
  if (absolute < MINUTE) {
    return format.format(seconds, 'second');
  }
  if (absolute < HOUR) {
    return format.format(Math.trunc(seconds / MINUTE), 'minute');
  }
  if (absolute < DAY) {
    return format.format(Math.trunc(seconds / HOUR), 'hour');
  }
  return format.format(Math.trunc(seconds / DAY), 'day');
}
