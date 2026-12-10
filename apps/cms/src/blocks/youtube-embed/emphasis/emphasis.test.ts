import { describe, expect, it } from 'vitest';

import { escapeEmphasis, isEmphasisProne, unescapeEmphasis } from '.';

// 判定の根拠は lexical の italic/bold transformer の実測(markdown.integration.test.ts の
// soundness matrix が本物の editorConfig で裏付ける)。ここでは判定規則そのものを固定する。
describe('isEmphasisProne', () => {
  it.each([
    'https://youtu.be/_abcdefghi_',
    'https://youtu.be/__abcdefgh_',
    'https://www.youtube.com/watch?v=_abcdefghi_',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=_x_',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=*x*',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=a*b*c',
  ])('flags %j (two delimiters that can pair)', (url) => {
    expect(isEmphasisProne(url)).toBe(true);
  });

  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    // 区切りが 1 つだけなら対になる相手がいないので分割されない(実測)。
    'https://youtu.be/_abcdefghij',
    'https://youtu.be/abcdefghij_',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=*x',
    // 語中の _ だけなら intraword: false の italic/bold は発火しない(実測)。
    'https://youtu.be/a_b_cdefghi',
    'https://youtu.be/ab_cdefghij',
  ])('does not flag %j', (url) => {
    expect(isEmphasisProne(url)).toBe(false);
  });

  it('ignores backslash-escaped delimiters (lexical reads \\_ / \\* as literal characters)', () => {
    expect(isEmphasisProne('https://youtu.be/\\_abcdefghi\\_')).toBe(false);
    expect(isEmphasisProne('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=\\*x\\*')).toBe(false);
  });
});

describe('escapeEmphasis / unescapeEmphasis', () => {
  it('backslash-escapes every _ and *', () => {
    expect(escapeEmphasis('https://www.youtube.com/watch?v=_abcdefghi_&t=*x*')).toBe('https://www.youtube.com/watch?v=\\_abcdefghi\\_&t=\\*x\\*');
  });

  it('leaves other characters untouched', () => {
    expect(escapeEmphasis('https://youtu.be/dQw4w9WgX-Q?t=42')).toBe('https://youtu.be/dQw4w9WgX-Q?t=42');
  });

  it('unescapeEmphasis reverses escapeEmphasis', () => {
    const url = 'https://youtu.be/__abcdefgh_?t=*x*';
    expect(unescapeEmphasis(escapeEmphasis(url))).toBe(url);
  });

  it('unescapeEmphasis keeps other backslash sequences literal (lexical does not unescape them)', () => {
    expect(unescapeEmphasis('https://youtu.be/\\-abcdefghij')).toBe('https://youtu.be/\\-abcdefghij');
  });

  it('an escaped URL is never emphasis-prone', () => {
    expect(isEmphasisProne(escapeEmphasis('https://youtu.be/__abcdefgh_?t=*x*'))).toBe(false);
  });
});
