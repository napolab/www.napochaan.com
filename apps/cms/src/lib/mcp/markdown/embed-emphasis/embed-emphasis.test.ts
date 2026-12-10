import { describe, expect, it } from 'vitest';

import { createEmbedEmphasisValidator } from '.';

// 「この block の URL か」はテスト用に example.com/embed/ で始まるものとする。
const isEmbedURL = (url: string): boolean => url.startsWith('https://example.com/embed/');

const validate = createEmbedEmphasisValidator({
  isEmbedURL,
  bareURLHint: (line) => `bare: ${line}`,
  captionHint: (line) => `caption: ${line}`,
});

describe('createEmbedEmphasisValidator: standalone bare URL lines', () => {
  it('rejects an emphasis-prone embed URL line, quoting the line', () => {
    expect(validate('https://example.com/embed/_a_')).toEqual(['bare: https://example.com/embed/_a_']);
  });

  it('checks the trimmed line', () => {
    expect(validate('   https://example.com/embed/_a_   ')).toHaveLength(1);
  });

  it('treats a backslash-escaped line as the embed URL and accepts it', () => {
    expect(validate('https://example.com/embed/\\_a\\_')).toEqual([]);
  });

  it('accepts a safe embed URL line', () => {
    expect(validate('https://example.com/embed/a_b')).toEqual([]);
  });

  it('ignores lines whose URL is not an embed URL', () => {
    expect(validate('https://example.org/_a_')).toEqual([]);
  });

  it('ignores URLs with other text around them (inline)', () => {
    expect(validate('see https://example.com/embed/_a_ here')).toEqual([]);
  });
});

describe('createEmbedEmphasisValidator: standalone [caption](URL) lines', () => {
  it('rejects a caption with unescaped emphasis markers, quoting the line', () => {
    const line = '[@_napo_ の VJ](https://example.com/embed/1)';
    expect(validate(line)).toEqual([`caption: ${line}`]);
  });

  it.each(['[a *b* c](https://example.com/embed/1)', '[a ~~b~~ c](https://example.com/embed/1)', '[a `b` c](https://example.com/embed/1)', '  [a *b* c](https://example.com/embed/1)  '])(
    'rejects %j',
    (line) => {
      expect(validate(line)).toHaveLength(1);
    },
  );

  it.each([
    '[@\\_napo\\_ の VJ](https://example.com/embed/1)',
    '[a \\~\\~b\\~\\~ c](https://example.com/embed/1)',
    '[snake_case](https://example.com/embed/1)',
    '[VJ](https://example.com/embed/1)',
    // リンク先は書式に食われない(実測)ので、caption が安全なら URL 側の記号は問わない。
    '[VJ](https://example.com/embed/_a_)',
  ])('accepts %j', (line) => {
    expect(validate(line)).toEqual([]);
  });

  // lexical の link importer は [caption](URL "title") も受け付ける(実測: 埋め込みになり caption が食われる)。
  it('also checks a [caption](URL "title") line', () => {
    expect(validate('[@_napo_](https://example.com/embed/1 "t")')).toHaveLength(1);
    expect(validate('[@\\_napo\\_](https://example.com/embed/1 "t")')).toEqual([]);
  });

  it('ignores captioned links to non-embed URLs', () => {
    expect(validate('[a *b* c](https://example.org/1)')).toEqual([]);
  });

  it('ignores captioned links with other text around them (inline links)', () => {
    expect(validate('前文 [a *b* c](https://example.com/embed/1) 後文')).toEqual([]);
  });

  it('ignores a line holding two links (not a standalone link)', () => {
    expect(validate('[a](https://example.com/embed/1) [*b*](https://example.com/embed/2)')).toEqual([]);
  });
});

describe('createEmbedEmphasisValidator: scanning', () => {
  it('reports one violation per offending line, in order', () => {
    const markdown = ['intro', '', 'https://example.com/embed/_a_', '', '[a *b* c](https://example.com/embed/1)', '', 'outro'].join('\n');
    expect(validate(markdown)).toEqual(['bare: https://example.com/embed/_a_', 'caption: [a *b* c](https://example.com/embed/1)']);
  });

  it('does not scan inside ``` fences (example text)', () => {
    expect(validate(['```', 'https://example.com/embed/_a_', '[a *b* c](https://example.com/embed/1)', '```'].join('\n'))).toEqual([]);
  });
});
