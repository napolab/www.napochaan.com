import { describe, expect, it } from 'vitest';

import { formatYouTubeEmbedMarkdown } from '.';

const ID = 'dQw4w9WgXcQ';
const URL_HTTPS = `https://www.youtube.com/watch?v=${ID}`;

describe('formatYouTubeEmbedMarkdown', () => {
  it('emits a bare URL line when the caption is empty', () => {
    expect(formatYouTubeEmbedMarkdown(URL_HTTPS, '')).toBe(URL_HTTPS);
  });

  it('emits a [caption](url) line when a caption is present', () => {
    expect(formatYouTubeEmbedMarkdown(URL_HTTPS, 'Rick roll')).toBe(`[Rick roll](${URL_HTTPS})`);
  });

  it('escapes [ and ] in the caption as \\[ and \\] (CommonMark-valid output)', () => {
    expect(formatYouTubeEmbedMarkdown(URL_HTTPS, 'a [b] c')).toBe(`[a \\[b\\] c](${URL_HTTPS})`);
  });

  it('leaves parentheses in the caption unescaped', () => {
    expect(formatYouTubeEmbedMarkdown(URL_HTTPS, 'live (2024)')).toBe(`[live (2024)](${URL_HTTPS})`);
  });

  it('backslash-escapes _ / * in a caption-less emphasis-prone URL', () => {
    expect(formatYouTubeEmbedMarkdown('https://youtu.be/_abcdefghi_', '')).toBe('https://youtu.be/\\_abcdefghi\\_');
  });

  it('does not escape the URL inside [caption](url)', () => {
    expect(formatYouTubeEmbedMarkdown('https://youtu.be/_abcdefghi_', 'live')).toBe('[live](https://youtu.be/_abcdefghi_)');
  });

  it('always backslash-escapes _ * ` ~ in the caption', () => {
    expect(formatYouTubeEmbedMarkdown(URL_HTTPS, '@_napo_ の VJ')).toBe(`[@\\_napo\\_ の VJ](${URL_HTTPS})`);
  });

  it('trims the stored url before emitting', () => {
    expect(formatYouTubeEmbedMarkdown(`${URL_HTTPS} `, 'live')).toBe(`[live](${URL_HTTPS})`);
    expect(formatYouTubeEmbedMarkdown(` ${URL_HTTPS} `, '')).toBe(URL_HTTPS);
  });
});
