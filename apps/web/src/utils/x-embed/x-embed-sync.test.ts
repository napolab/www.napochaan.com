import { describe, expect, it } from 'vitest';

import { formatXEmbedMarkdown as formatCMS, isEmphasisProne as isEmphasisProneCMS } from '../../../../cms/src/blocks/x-embed/markdown-format';
import { parseXPostURL as parseCMS } from '../../../../cms/src/blocks/x-embed/parse-url';
import { formatXEmbedMarkdown as formatWeb, isEmphasisProne as isEmphasisProneWeb } from './markdown-format';
import { parseXPostURL as parseWeb } from './parse-url';

// cms validates x-embed URLs on write and owns the Markdown syntax (MCP jsx.export);
// web renders the widget from the status id and emits the same Markdown for llms.txt /
// .md. The two copies must agree, so this imports both workspaces' modules
// (cross-module-sync-test).
const ID = '1234567890123456789';

const URL_CASES = [
  `https://x.com/naporitan/status/${ID}`,
  `https://www.x.com/naporitan/status/${ID}`,
  `https://mobile.x.com/naporitan/status/${ID}`,
  `https://twitter.com/naporitan/status/${ID}`,
  `https://www.twitter.com/naporitan/status/${ID}`,
  `https://mobile.twitter.com/naporitan/status/${ID}`,
  `https://x.com/naporitan/status/${ID}?s=20&t=abc`,
  `https://x.com/vj_example01/status/${ID}?a=Abc123Def4g_H5iJkL&s=20`,
  `https://x.com/naporitan/status/${ID}/video/1`,
  `https://x.com/naporitan/status/${ID}/photo/1`,
  `https://x.com/i/status/${ID}`,
  `https://x.com/i/web/status/${ID}`,
  `https://x.com/I/status/${ID}`,
  `https://x.com/_a_/status/${ID}`,
  `https://x.com:8443/naporitan/status/${ID}`,
  `  https://x.com/naporitan/status/${ID}  `,
  `http://x.com/naporitan/status/${ID}`,
  `https://x.com/naporitan`,
  `https://x.com/naporitan/status/abc`,
  `https://x.com/naporitan/status/12345678901234567890`,
  `https://x.com/sixteen_chars_xx/status/${ID}`,
  `https://example.com/naporitan/status/${ID}`,
  `https://youtu.be/dQw4w9WgXcQ`,
  ID,
  '',
  'not a url',
];

const CAPTION_CASES = ['', 'VJ', 'a [b] c', 'live (2026)'];

describe('x-embed web ⇔ cms copies', () => {
  it.each(URL_CASES)('parse-url agrees on %j', (url) => {
    expect(parseWeb(url)).toEqual(parseCMS(url));
  });

  it.each(URL_CASES)('isEmphasisProne agrees on %j', (url) => {
    expect(isEmphasisProneWeb(url)).toBe(isEmphasisProneCMS(url));
  });

  it.each(URL_CASES.flatMap((url) => CAPTION_CASES.map((caption) => [url, caption] as const)))('markdown-format agrees on %j / caption %j', (url, caption) => {
    expect(formatWeb(url, caption)).toBe(formatCMS(url, caption));
  });
});
