import { linkify } from './linkify';

describe('linkify', () => {
  it.each([
    [
      'keeps a text without an address as one text part',
      'plain words',
      [{ text: 'plain words', href: null }],
    ],
    [
      'makes a link of an https address in the middle of a text',
      'see https://e.co/a?x=1&y=2 now',
      [
        { text: 'see ', href: null },
        { text: 'https://e.co/a?x=1&y=2', href: 'https://e.co/a?x=1&y=2' },
        { text: ' now', href: null },
      ],
    ],
    [
      'keeps the closing punctuation out of the link',
      '(read http://e.co/x).',
      [
        { text: '(read ', href: null },
        { text: 'http://e.co/x', href: 'http://e.co/x' },
        { text: ').', href: null },
      ],
    ],
    [
      'links two addresses',
      'https://a.co https://b.co',
      [
        { text: 'https://a.co', href: 'https://a.co' },
        { text: ' ', href: null },
        { text: 'https://b.co', href: 'https://b.co' },
      ],
    ],
    [
      'does not link a text that only looks like an address',
      'javascript:alert(1) and https://',
      [{ text: 'javascript:alert(1) and https://', href: null }],
    ],
    [
      'does not link an address that the URL parser rejects',
      'bad http://[x here',
      [{ text: 'bad http://[x here', href: null }],
    ],
  ])('%s', (_name, input, expected) => {
    expect(linkify(input)).toEqual(expected);
  });
});
