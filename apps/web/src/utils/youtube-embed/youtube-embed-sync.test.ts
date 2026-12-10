import { describe, expect, it } from 'vitest';

import { escapeEmphasis as escapeCMS, isEmphasisProne as isProneCMS } from '../../../../cms/src/blocks/youtube-embed/emphasis';
import { formatYouTubeEmbedMarkdown as formatCMS } from '../../../../cms/src/blocks/youtube-embed/markdown-format';
import { parseYouTubeVideoID as parseCMS } from '../../../../cms/src/blocks/youtube-embed/parse-url';
import { escapeEmphasis as escapeWeb, isEmphasisProne as isProneWeb } from './emphasis';
import { formatYouTubeEmbedMarkdown as formatWeb } from './markdown-format';
import { parseYouTubeVideoID as parseWeb } from './parse-url';

// cms validates youtube-embed URLs on write and owns the Markdown syntax (MCP jsx.export);
// web renders the iframe and emits the same Markdown for llms.txt / .md. The two copies
// must agree, so this imports both workspaces' modules (cross-module-sync-test).
const ID = 'dQw4w9WgXcQ';

const URL_CASES = [
  `https://www.youtube.com/watch?v=${ID}`,
  `https://www.youtube.com/watch?v=${ID}&t=42s`,
  `https://youtu.be/${ID}`,
  `https://www.youtube.com/embed/${ID}`,
  `https://www.youtube.com/shorts/${ID}`,
  `https://m.youtube.com/watch?v=${ID}`,
  `https://www.youtube-nocookie.com/embed/${ID}`,
  `  https://youtu.be/${ID}  `,
  `http://www.youtube.com/watch?v=${ID}`,
  `https://vimeo.com/${ID}`,
  'https://www.youtube.com/watch',
  'https://www.youtube.com/watch?v=short',
  'https://www.youtube.com/watch?v=dQw4w9WgX!Q',
  ID,
  '',
  'not a url',
];

const CAPTION_CASES = ['', 'Rick roll', 'a [b] c', 'live (2024)'];

// 強調として分割されうる URL(caption なしの export でエスケープされる)とその境界例。
const EMPHASIS_URL_CASES = [
  `https://www.youtube.com/watch?v=${ID}`,
  'https://youtu.be/_abcdefghi_',
  'https://youtu.be/__abcdefgh_',
  'https://youtu.be/_abcdefghij',
  'https://youtu.be/a_b_cdefghi',
  'https://www.youtube.com/watch?v=_abcdefghi_&t=_x_',
  `https://www.youtube.com/watch?v=${ID}&t=*x*`,
  `https://www.youtube.com/watch?v=${ID}&t=\\*x\\*`,
  'https://youtu.be/\\_abcdefghi\\_',
];

describe('youtube-embed web ⇔ cms copies', () => {
  it.each(URL_CASES)('parse-url agrees on %j', (url) => {
    expect(parseWeb(url)).toEqual(parseCMS(url));
  });

  it.each(CAPTION_CASES)('markdown-format agrees on caption %j', (caption) => {
    const url = `https://www.youtube.com/watch?v=${ID}`;

    expect(formatWeb(url, caption)).toBe(formatCMS(url, caption));
  });

  it.each(EMPHASIS_URL_CASES)('emphasis detection and escape agree on %j', (url) => {
    expect(isProneWeb(url)).toBe(isProneCMS(url));
    expect(escapeWeb(url)).toBe(escapeCMS(url));
  });

  it.each(EMPHASIS_URL_CASES.flatMap((url) => CAPTION_CASES.map((caption) => [url, caption] as const)))('markdown-format agrees on %j with caption %j', (url, caption) => {
    expect(formatWeb(url, caption)).toBe(formatCMS(url, caption));
  });
});
