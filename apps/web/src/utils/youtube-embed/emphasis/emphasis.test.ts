import { describe, expect, it } from 'vitest';

import { escapeEmphasis, isEmphasisProne } from '.';

// 判定規則の網羅と実測の裏付けは cms 側(apps/cms/src/blocks/youtube-embed/emphasis)の責務。
// cms との一致は youtube-embed-sync.test.ts が固定する。ここでは web 側の振る舞いの要点だけ。
describe('isEmphasisProne', () => {
  it('flags a URL with a pair of boundary _', () => {
    expect(isEmphasisProne('https://youtu.be/_abcdefghi_')).toBe(true);
  });

  it('does not flag a single unpairable _', () => {
    expect(isEmphasisProne('https://youtu.be/_abcdefghij')).toBe(false);
  });

  it('ignores backslash-escaped delimiters', () => {
    expect(isEmphasisProne('https://youtu.be/\\_abcdefghi\\_')).toBe(false);
  });
});

describe('escapeEmphasis', () => {
  it('backslash-escapes every _ and *', () => {
    expect(escapeEmphasis('https://youtu.be/_abcdefghi_?t=*x*')).toBe('https://youtu.be/\\_abcdefghi\\_?t=\\*x\\*');
  });
});
