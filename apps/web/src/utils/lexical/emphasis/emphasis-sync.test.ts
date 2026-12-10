import { describe, expect, it } from 'vitest';

import { escapeEmphasis as escapeCMS, isEmphasisProne as isProneCMS, needsEmphasisEscape as needsEscapeCMS, unescapeEmphasis as unescapeCMS } from '../../../../../cms/src/utils/lexical/emphasis';
import { escapeEmphasis as escapeWeb, isEmphasisProne as isProneWeb, needsEmphasisEscape as needsEscapeWeb, unescapeEmphasis as unescapeWeb } from '.';

// cms は write 側の検証と MCP export、web は llms.txt / .md の書き出しで同じ判定と
// エスケープを使う。2 つの複製が一致することを両方 import して固定する(cross-module-sync-test)。
const CASES = [
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
  'https://youtu.be/_abcdefghi_',
  'https://youtu.be/__abcdefgh_',
  'https://youtu.be/_abcdefghij',
  'https://youtu.be/a_b_cdefghi',
  'https://www.youtube.com/watch?v=_abcdefghi_&t=_x_',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=*x*',
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=\\*x\\*',
  'https://youtu.be/\\_abcdefghi\\_',
  'https://x.com/_a_/status/1',
  'https://x.com/_a/status/1',
  'https://x.com/a/status/1?t=a~~b~~',
  'https://x.com/a/status/1?t=a~b',
  'https://x.com/a/status/1?t=a`b`',
  '@_napo_ の VJ',
  'a *b* c',
  'a ~~b~~ c',
  'a `b` c',
  'a \\~\\~b\\~\\~ c',
  'snake_case',
  'https://x.com/a/status/1?t=_x\\\\_',
  'https://x.com/a/status/1?t=\\\\_x\\\\_',
  'https://x.com/a/status/1?t=\\_x',
  'a \\\\ b',
  '',
];

describe('emphasis web ⇔ cms copies', () => {
  it.each(CASES)('detection and escape agree on %j', (text) => {
    expect(isProneWeb(text)).toBe(isProneCMS(text));
    expect(escapeWeb(text)).toBe(escapeCMS(text));
    expect(unescapeWeb(text)).toBe(unescapeCMS(text));
    expect(needsEscapeWeb(text)).toBe(needsEscapeCMS(text));
  });
});
