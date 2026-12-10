import { unescapeLinkCaption } from '@utils/lexical/link-embed';
import { describe, expect, it } from 'vitest';

import { formatXEmbedMarkdown } from '.';

const ID = '1234567890123456789';
const URL_HTTPS = `https://x.com/naporitan/status/${ID}`;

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

  // 素の URL 行は lexical の text format transformer に分割されうる。emphasis-prone な URL は
  // _ / * / ` / ~ をエスケープして書き出す(importer が文字どおりに戻す — 実測)。
  // screen name も query も落とさない(書かれた URL のまま往復する)。
  it('backslash-escapes a caption-less emphasis-prone URL losslessly', () => {
    expect(formatXEmbedMarkdown('https://x.com/_a_/status/1', '')).toBe('https://x.com/\\_a\\_/status/1');
    expect(formatXEmbedMarkdown('https://twitter.com/naporitan/status/1?t=_x_', '')).toBe('https://twitter.com/naporitan/status/1?t=\\_x\\_');
    expect(formatXEmbedMarkdown('https://x.com/a/status/1?t=a~~b~~', '')).toBe('https://x.com/a/status/1?t=a\\~\\~b\\~\\~');
  });

  it('leaves a URL with a single (unpairable) _ as written', () => {
    expect(formatXEmbedMarkdown('https://x.com/_a/status/1', '')).toBe('https://x.com/_a/status/1');
  });

  it('keeps an emphasis-prone URL as written inside [caption](url) (link destinations are not split)', () => {
    expect(formatXEmbedMarkdown('https://x.com/_a_/status/1', 'cap')).toBe('[cap](https://x.com/_a_/status/1)');
  });

  // caption の _ * ` ~ は常にエスケープする(リンクテキストは書式に食われて記号が黙って消える)。
  it('always backslash-escapes _ * ` ~ in the caption', () => {
    expect(formatXEmbedMarkdown(URL_HTTPS, '@_napo_ の VJ')).toBe(`[@\\_napo\\_ の VJ](${URL_HTTPS})`);
    expect(formatXEmbedMarkdown(URL_HTTPS, 'a *b* ~~c~~ `d`')).toBe(`[a \\*b\\* \\~\\~c\\~\\~ \\\`d\\\`](${URL_HTTPS})`);
  });

  // 前後に空白の残った url をそのまま出すと [caption](URL ) が link として import されず、
  // 埋め込みが黙って失われる(実測)。
  it('trims the stored url before emitting', () => {
    expect(formatXEmbedMarkdown(`${URL_HTTPS} `, 'VJ')).toBe(`[VJ](${URL_HTTPS})`);
    expect(formatXEmbedMarkdown(` ${URL_HTTPS} `, '')).toBe(URL_HTTPS);
    expect(formatXEmbedMarkdown(' https://x.com/_a_/status/1 ', '')).toBe('https://x.com/\\_a\\_/status/1');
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
