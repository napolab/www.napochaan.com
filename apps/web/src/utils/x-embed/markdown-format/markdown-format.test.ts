import { describe, expect, it } from 'vitest';

import { formatXEmbedMarkdown } from '.';

const URL_PLAIN = 'https://x.com/jack/status/20';

describe('formatXEmbedMarkdown', () => {
  it('emits the URL as written when the caption is empty', () => {
    expect(formatXEmbedMarkdown(URL_PLAIN, '')).toBe(URL_PLAIN);
  });

  it('emits a [caption](url) line when a caption is present', () => {
    expect(formatXEmbedMarkdown(URL_PLAIN, 'first post')).toBe(`[first post](${URL_PLAIN})`);
  });

  it('keeps an emphasis-prone URL inside [caption](url) as written', () => {
    expect(formatXEmbedMarkdown('https://x.com/_a_/status/1', 'cap')).toBe('[cap](https://x.com/_a_/status/1)');
  });

  it('escapes [ and ] in the caption as \\[ and \\]', () => {
    expect(formatXEmbedMarkdown(URL_PLAIN, 'a [b] c')).toBe(`[a \\[b\\] c](${URL_PLAIN})`);
  });

  it('always backslash-escapes _ * ` ~ in the caption', () => {
    expect(formatXEmbedMarkdown(URL_PLAIN, '@_napo_ の VJ')).toBe(`[@\\_napo\\_ の VJ](${URL_PLAIN})`);
    expect(formatXEmbedMarkdown(URL_PLAIN, 'a ~~b~~ `c`')).toBe(`[a \\~\\~b\\~\\~ \\\`c\\\`](${URL_PLAIN})`);
  });

  it('backslash-escapes an emphasis-prone bare URL, keeping the screen name and query', () => {
    expect(formatXEmbedMarkdown('https://x.com/_a_/status/1234567890123456789', '')).toBe('https://x.com/\\_a\\_/status/1234567890123456789');
    expect(formatXEmbedMarkdown('https://x.com/jack/status/20?t=a~~b~~', '')).toBe('https://x.com/jack/status/20?t=a\\~\\~b\\~\\~');
  });

  it('trims the stored url before emitting', () => {
    expect(formatXEmbedMarkdown(`${URL_PLAIN} `, 'VJ')).toBe(`[VJ](${URL_PLAIN})`);
    expect(formatXEmbedMarkdown(` ${URL_PLAIN} `, '')).toBe(URL_PLAIN);
  });
});
