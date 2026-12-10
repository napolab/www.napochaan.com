import { unescapeLinkCaption } from '@utils/lexical/link-embed';
import { describe, expect, it } from 'vitest';

import { formatXEmbedMarkdown, isEmphasisProne } from '.';

const ID = '1234567890123456789';
const URL_HTTPS = `https://x.com/naporitan/status/${ID}`;

// 実測(実 convertMarkdownToLexical + blogEditorFeatures)で単独行の URL が
// italic/bold transformer に 3 text node へ分割される形と、分割されない形。
describe('isEmphasisProne', () => {
  it('flags URLs whose bare line lexical splits into emphasis (measured)', () => {
    expect(isEmphasisProne('https://x.com/_a_/status/1')).toBe(true);
    expect(isEmphasisProne('https://x.com/__ab__/status/1')).toBe(true);
    expect(isEmphasisProne('https://x.com/*ab*/status/1')).toBe(true);
    // query 側の _x_ も italic 化される(実測: "...?t=" + italic "x")。
    expect(isEmphasisProne('https://x.com/naporitan/status/1?t=_x_')).toBe(true);
  });

  it('conservatively flags a word-boundary _ even when lexical happens to leave it intact (measured: _na_po_ survives)', () => {
    expect(isEmphasisProne('https://x.com/_na_po_/status/1')).toBe(true);
    expect(isEmphasisProne('https://x.com/a_/status/1')).toBe(true);
    expect(isEmphasisProne('https://x.com/_a/status/1')).toBe(true);
  });

  it('does not flag an underscore surrounded by alphanumerics on both sides', () => {
    expect(isEmphasisProne('https://x.com/a_b/status/1')).toBe(false);
    expect(isEmphasisProne('https://x.com/a_b_c/status/1')).toBe(false);
    expect(isEmphasisProne(`https://x.com/naporitan/status/${ID}?s=20&t=abc_def`)).toBe(false);
  });

  it('does not flag URLs without _ or *', () => {
    expect(isEmphasisProne(URL_HTTPS)).toBe(false);
    expect(isEmphasisProne(`https://x.com/i/status/${ID}`)).toBe(false);
  });
});

describe('formatXEmbedMarkdown', () => {
  it('emits a bare URL line when the caption is empty', () => {
    expect(formatXEmbedMarkdown(URL_HTTPS, '')).toBe(URL_HTTPS);
  });

  it('keeps the query string of a safe bare URL as written', () => {
    const url = `${URL_HTTPS}?s=20`;
    expect(formatXEmbedMarkdown(url, '')).toBe(url);
  });

  it('emits a [caption](url) line when a caption is present', () => {
    expect(formatXEmbedMarkdown(URL_HTTPS, 'VJ')).toBe(`[VJ](${URL_HTTPS})`);
  });

  it('escapes [ and ] in the caption as \\[ and \\] (CommonMark-valid output)', () => {
    expect(formatXEmbedMarkdown(URL_HTTPS, 'a [b] c')).toBe(`[a \\[b\\] c](${URL_HTTPS})`);
  });

  it('leaves parentheses in the caption unescaped', () => {
    expect(formatXEmbedMarkdown(URL_HTTPS, 'live (2024)')).toBe(`[live (2024)](${URL_HTTPS})`);
  });

  // read-path 正規化(mcp-write-strict): 単独行のままだと re-import で emphasis に
  // 分割されて埋め込みが黙って失われるため、caption なしの emphasis-prone URL は
  // 正準形 https://x.com/i/status/<ID> で書き出す(screen name / query は落ちる)。
  it('normalizes a caption-less emphasis-prone URL to the canonical /i/status/<ID> form', () => {
    expect(formatXEmbedMarkdown('https://x.com/_a_/status/1', '')).toBe('https://x.com/i/status/1');
    expect(formatXEmbedMarkdown('https://twitter.com/naporitan/status/1?t=_x_', '')).toBe('https://x.com/i/status/1');
  });

  it('keeps an emphasis-prone URL as written when a caption is present (link destinations are not mangled)', () => {
    expect(formatXEmbedMarkdown('https://x.com/_a_/status/1', 'cap')).toBe('[cap](https://x.com/_a_/status/1)');
  });

  it('keeps an emphasis-prone URL as written when it is not a parsable X post URL', () => {
    expect(formatXEmbedMarkdown('https://x.com/*ab*/status/1', '')).toBe('https://x.com/*ab*/status/1');
  });
});

// escape(この module)⇔ unescape(汎用層 @utils/lexical/link-embed)は別 module に
// 分かれた 1:1 の対。片側だけの変更でこのペアが壊れないよう、両方を import して
// 逆変換になっていることをここで固定する(cross-module-sync-test)。
describe('escapeCaption ⇔ unescapeLinkCaption round-trip', () => {
  it('round-trips a caption through format + unescape (link-text portion)', () => {
    const formatted = formatXEmbedMarkdown(URL_HTTPS, 'a [b] c');
    const linkText = formatted.slice(1, formatted.indexOf('](', 1));
    expect(unescapeLinkCaption(linkText)).toBe('a [b] c');
  });
});
