import { unescapeLinkCaption } from '@utils/lexical/link-embed';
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

  // 素の URL 行は lexical の italic/bold transformer に分割されうる。対になる _ / * を
  // 含む URL は \_ / \* にエスケープして書き出す(importer が文字どおりに戻す — 実測)。
  it('backslash-escapes _ in a caption-less emphasis-prone URL', () => {
    expect(formatYouTubeEmbedMarkdown('https://youtu.be/_abcdefghi_', '')).toBe('https://youtu.be/\\_abcdefghi\\_');
  });

  it('backslash-escapes * in a caption-less emphasis-prone URL', () => {
    expect(formatYouTubeEmbedMarkdown(`${URL_HTTPS}&t=*x*`, '')).toBe(`${URL_HTTPS}&t=\\*x\\*`);
  });

  it('leaves a URL with a single (unpairable) _ as written', () => {
    expect(formatYouTubeEmbedMarkdown('https://youtu.be/_abcdefghij', '')).toBe('https://youtu.be/_abcdefghij');
  });

  it('does not escape the URL inside [caption](url) (the link destination is never split)', () => {
    expect(formatYouTubeEmbedMarkdown('https://youtu.be/_abcdefghi_', 'live')).toBe('[live](https://youtu.be/_abcdefghi_)');
  });

  // caption の _ * ` ~ は常に \_ \* \` \~ にエスケープする(リンクテキストは書式に食われて
  // 記号が黙って消える。importer がエスケープを文字どおりに戻すので往復で 1 文字も変わらない — 実測)。
  it('always backslash-escapes _ * ` ~ in the caption', () => {
    expect(formatYouTubeEmbedMarkdown(URL_HTTPS, '@_napo_ の VJ')).toBe(`[@\\_napo\\_ の VJ](${URL_HTTPS})`);
    expect(formatYouTubeEmbedMarkdown(URL_HTTPS, 'a *b* ~~c~~ `d`')).toBe(`[a \\*b\\* \\~\\~c\\~\\~ \\\`d\\\`](${URL_HTTPS})`);
    expect(formatYouTubeEmbedMarkdown(URL_HTTPS, 'snake_case')).toBe(`[snake\\_case](${URL_HTTPS})`);
  });

  // 前後に空白の残った url をそのまま出すと [caption](URL ) が link として import されず、
  // 埋め込みが黙って失われる(実測)。
  it('trims the stored url before emitting', () => {
    expect(formatYouTubeEmbedMarkdown(` ${URL_HTTPS} `, '')).toBe(URL_HTTPS);
    expect(formatYouTubeEmbedMarkdown(`${URL_HTTPS} `, 'live')).toBe(`[live](${URL_HTTPS})`);
    expect(formatYouTubeEmbedMarkdown(' https://youtu.be/_abcdefghi_ ', '')).toBe('https://youtu.be/\\_abcdefghi\\_');
  });
});

// escape(この module)⇔ unescape(汎用層 @utils/lexical/link-embed)は別 module に
// 分かれた 1:1 の対。片側だけの変更でこのペアが壊れないよう、両方を import して
// 逆変換になっていることをここで固定する(cross-module-sync-test)。
describe('escapeCaption ⇔ unescapeLinkCaption round-trip', () => {
  it('unescapeLinkCaption reverses the escape applied by formatYouTubeEmbedMarkdown', () => {
    expect(unescapeLinkCaption('a \\[b\\] c')).toBe('a [b] c');
  });

  it('round-trips a caption through format + unescape (link-text portion)', () => {
    const formatted = formatYouTubeEmbedMarkdown(URL_HTTPS, 'a [b] c');
    const linkText = formatted.slice(1, formatted.indexOf('](', 1));
    expect(unescapeLinkCaption(linkText)).toBe('a [b] c');
  });

  it('leaves captions without escapes unchanged', () => {
    expect(unescapeLinkCaption('plain caption')).toBe('plain caption');
  });
});
