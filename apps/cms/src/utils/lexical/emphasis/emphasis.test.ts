import { describe, expect, it } from 'vitest';

import { escapeEmphasis, isEmphasisProne, needsEmphasisEscape, unescapeEmphasis } from '.';

// 判定の根拠は lexical の text format transformer(italic/bold/strikethrough/inline code)の
// 実測(markdown.integration.test.ts の soundness matrix が本物の editorConfig で裏付ける)。
// ここでは判定規則そのものを固定する。
describe('isEmphasisProne', () => {
  it.each([
    'https://youtu.be/_abcdefghi_',
    'https://youtu.be/__abcdefgh_',
    'https://www.youtube.com/watch?v=_abcdefghi_',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=_x_',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=*x*',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=a*b*c',
    'https://x.com/_a_/status/1',
    'https://x.com/_a/status/1?t=b_',
    '@_napo_ の VJ',
    'a *b* c',
  ])('flags %j (two _ / * delimiters that can pair)', (text) => {
    expect(isEmphasisProne(text)).toBe(true);
  });

  // ~~ は strikethrough、`…` は inline code として分割される(実測)。単独の ~ が対になるかは
  // 見ず、2 つ以上あれば保守的に true にする(a~b~c は実測では残るが拒否側に倒す)。
  it.each(['https://x.com/a/status/1?t=a~~b~~', 'a ~~b~~ c', 'https://x.com/a/status/1?t=a~b~c', 'https://x.com/a/status/1?t=a`b`', 'a `b` c'])('flags %j (two or more ~ / ` delimiters)', (text) => {
    expect(isEmphasisProne(text)).toBe(true);
  });

  it.each([
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    // 区切りが 1 つだけなら対になる相手がいないので分割されない(実測)。
    'https://youtu.be/_abcdefghij',
    'https://youtu.be/abcdefghij_',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=*x',
    'https://x.com/_a/status/1',
    'https://x.com/a_/status/1',
    'https://x.com/a/status/1?t=a~b',
    'https://x.com/a/status/1?t=a`b',
    // 語中の _ だけなら intraword: false の italic/bold は発火しない(実測)。
    'https://youtu.be/a_b_cdefghi',
    'https://youtu.be/ab_cdefghij',
    'https://x.com/a_b/status/1?t=c_d',
    'snake_case',
    // ^ / == は blogEditorFeatures では書式にならない(実測)。
    'a ^x^ c',
    'a ==x== c',
  ])('does not flag %j', (text) => {
    expect(isEmphasisProne(text)).toBe(false);
  });

  it('ignores backslash-escaped delimiters (lexical reads \\_ / \\* / \\` / \\~ as literal characters)', () => {
    expect(isEmphasisProne('https://youtu.be/\\_abcdefghi\\_')).toBe(false);
    expect(isEmphasisProne('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=\\*x\\*')).toBe(false);
    expect(isEmphasisProne('a \\~\\~b\\~\\~ c')).toBe(false);
    expect(isEmphasisProne('a \\`b\\` c')).toBe(false);
  });

  // 終了区切りは直前が \\ でも終了になる(lexical の ((?<!\\)|(?<=\\\\))(tag))。開始区切りは
  // 直前にバックスラッシュがあると開始にならない。
  it('counts a closing delimiter preceded by two backslashes (lexical still closes on \\\\_)', () => {
    expect(isEmphasisProne('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=_x\\\\_')).toBe(true);
    expect(isEmphasisProne('https://x.com/a/status/1?t=*x\\\\*')).toBe(true);
  });

  it('does not flag when no delimiter can open (every delimiter has a backslash before it)', () => {
    expect(isEmphasisProne('https://x.com/a/status/1?t=\\\\_x\\\\_')).toBe(false);
    expect(isEmphasisProne('https://x.com/a/status/1?t=\\_x\\\\\\_')).toBe(false);
  });
});

// get_post の出力(エスケープ済み)が update_post の検証を必ず通ることの性質テスト。
const ESCAPE_FIXTURES = [
  'https://youtu.be/_abcdefghi_',
  'https://x.com/a/status/1?t=_x\\\\_',
  'https://x.com/a/status/1?t=\\_x\\_',
  'https://x.com/a/status/1?t=\\\\_x\\\\_',
  'https://x.com/a/status/1?t=\\\\\\_x_',
  'a \\ b _c_ *d* ~~e~~ `f`',
  '\\*\\*bold\\*\\*',
  '@_napo_ の VJ',
];

describe('escapeEmphasis output', () => {
  it.each(ESCAPE_FIXTURES)('is never emphasis-prone: %j', (text) => {
    expect(isEmphasisProne(escapeEmphasis(text))).toBe(false);
  });

  it.each(ESCAPE_FIXTURES)('unescapes back to the original: %j', (text) => {
    expect(unescapeEmphasis(escapeEmphasis(text))).toBe(text);
  });
});

describe('needsEmphasisEscape', () => {
  it('is true for emphasis-prone text', () => {
    expect(needsEmphasisEscape('https://youtu.be/_abcdefghi_')).toBe(true);
  });

  // \_ はそのまま書き出すと importer に _ へ戻されてバックスラッシュが消える。
  it('is true when a literal backslash precedes a delimiter (the importer would drop it)', () => {
    expect(needsEmphasisEscape('https://x.com/a/status/1?t=\\_x')).toBe(true);
  });

  it('is false for text the importer reads back verbatim', () => {
    expect(needsEmphasisEscape('https://youtu.be/_abcdefghij')).toBe(false);
    expect(needsEmphasisEscape('a \\- b')).toBe(false);
  });
});

describe('escapeEmphasis / unescapeEmphasis', () => {
  it('backslash-escapes every _ * ` ~', () => {
    expect(escapeEmphasis('https://www.youtube.com/watch?v=_abcdefghi_&t=*x*')).toBe('https://www.youtube.com/watch?v=\\_abcdefghi\\_&t=\\*x\\*');
    expect(escapeEmphasis('a ~~b~~ `c`')).toBe('a \\~\\~b\\~\\~ \\`c\\`');
  });

  it('leaves other characters untouched', () => {
    expect(escapeEmphasis('https://youtu.be/dQw4w9WgX-Q?t=42')).toBe('https://youtu.be/dQw4w9WgX-Q?t=42');
  });

  it('unescapeEmphasis reverses escapeEmphasis', () => {
    const text = 'https://youtu.be/__abcdefgh_?t=*x*&u=~~a~~&v=`b`';
    expect(unescapeEmphasis(escapeEmphasis(text))).toBe(text);
  });

  it('unescapeEmphasis keeps other backslash sequences literal (lexical does not unescape them)', () => {
    expect(unescapeEmphasis('https://youtu.be/\\-abcdefghij')).toBe('https://youtu.be/\\-abcdefghij');
    expect(unescapeEmphasis('a \\\\ b')).toBe('a \\\\ b');
    // importer と同じ 1 パス置換: \\_ は \_ になる。
    expect(unescapeEmphasis('a\\\\_b')).toBe('a\\_b');
  });

  it('an escaped text is never emphasis-prone', () => {
    expect(isEmphasisProne(escapeEmphasis('https://youtu.be/__abcdefgh_?t=*x*&u=~~a~~&v=`b`'))).toBe(false);
  });
});
