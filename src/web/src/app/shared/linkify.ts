/** A piece of comment text: plain text, or a web address that becomes a link. */
export interface TextPart {
  text: string;
  href: string | null;
}

const ADDRESS = /https?:\/\/[^\s<>"']+/g;
const TRAILING = /[.,;:!?)\]]+$/;

function isWebAddress(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Splits a plain text into text parts and link parts. Only http and https addresses become links.
 * Closing punctuation after an address stays in the text.
 */
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(ADDRESS)) {
    const address = match[0].replace(TRAILING, '');
    if (!isWebAddress(address)) {
      continue;
    }
    if (match.index > last) {
      parts.push({ text: text.slice(last, match.index), href: null });
    }
    parts.push({ text: address, href: address });
    last = match.index + address.length;
  }
  if (last < text.length) {
    parts.push({ text: text.slice(last), href: null });
  }
  return parts;
}
