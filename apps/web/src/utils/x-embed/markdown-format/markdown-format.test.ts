import { describe, expect, it } from 'vitest';

import { formatXEmbedMarkdown, isEmphasisProne } from '.';

const URL_PLAIN = 'https://x.com/jack/status/20';

describe('isEmphasisProne', () => {
  it('is false for a URL without * or word-boundary underscores', () => {
    expect(isEmphasisProne(URL_PLAIN)).toBe(false);
    expect(isEmphasisProne('https://x.com/a_b/status/1')).toBe(false);
  });

  it('is true for a URL with an asterisk', () => {
    expect(isEmphasisProne('https://x.com/jack/status/20?x=*')).toBe(true);
  });

  it('is true for an underscore at a word boundary', () => {
    expect(isEmphasisProne('https://x.com/_a_/status/1')).toBe(true);
    expect(isEmphasisProne('https://x.com/a_/status/1')).toBe(true);
    expect(isEmphasisProne('https://x.com/_a/status/1')).toBe(true);
  });
});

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

  it('rewrites an emphasis-prone bare URL to the canonical /i/status/<id> form', () => {
    expect(formatXEmbedMarkdown('https://x.com/_a_/status/1234567890123456789', '')).toBe('https://x.com/i/status/1234567890123456789');
  });

  it('keeps an emphasis-prone bare URL as written when it cannot be parsed', () => {
    expect(formatXEmbedMarkdown('https://example.com/_a_/', '')).toBe('https://example.com/_a_/');
  });
});
