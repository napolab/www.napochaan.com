import { describe, expect, it } from 'vitest';

import { escapeEmphasis, isEmphasisProne } from '.';

// 判定規則の網羅と実測の裏付けは cms 側(apps/cms/src/utils/lexical/emphasis)の責務。
// cms との一致は emphasis-sync.test.ts が固定する。ここでは web 側の振る舞いの要点だけ。
describe('isEmphasisProne', () => {
  it('flags a text with a pair of boundary _', () => {
    expect(isEmphasisProne('https://youtu.be/_abcdefghi_')).toBe(true);
  });

  it('flags two or more ~ / `', () => {
    expect(isEmphasisProne('a ~~b~~ c')).toBe(true);
    expect(isEmphasisProne('a `b` c')).toBe(true);
  });

  it('does not flag a single unpairable _', () => {
    expect(isEmphasisProne('https://youtu.be/_abcdefghij')).toBe(false);
  });

  it('still counts a delimiter closed after two backslashes', () => {
    expect(isEmphasisProne('https://x.com/a/status/1?t=_x\\\\_')).toBe(true);
  });

  it('ignores backslash-escaped delimiters', () => {
    expect(isEmphasisProne('https://youtu.be/\\_abcdefghi\\_')).toBe(false);
    expect(isEmphasisProne('a \\~\\~b\\~\\~ \\`c\\`')).toBe(false);
  });
});

describe('escapeEmphasis', () => {
  it('backslash-escapes every _ * ` ~', () => {
    expect(escapeEmphasis('https://youtu.be/_abcdefghi_?t=*x*')).toBe('https://youtu.be/\\_abcdefghi\\_?t=\\*x\\*');
    expect(escapeEmphasis('a ~~b~~ `c`')).toBe('a \\~\\~b\\~\\~ \\`c\\`');
  });
});
