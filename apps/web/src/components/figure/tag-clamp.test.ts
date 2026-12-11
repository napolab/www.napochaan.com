import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

// Panda CSS is not loaded in the browser test project, so the cover corner tag's
// one-line clamp is pinned by reading the style source (same approach as the other *-css-sync tests).
const source = readFileSync(resolve(import.meta.dirname, 'styles.css.ts'), 'utf8');
const tagBlock = source.slice(source.indexOf('export const tag = css({'));

describe('figure corner tag', () => {
  it('stays on one line even when the caption falls back to a long alt text', () => {
    const block = tagBlock.slice(0, tagBlock.indexOf('});'));
    expect(block).toContain("whiteSpace: 'nowrap'");
    expect(block).toContain("overflow: 'hidden'");
    expect(block).toContain("textOverflow: 'ellipsis'");
    expect(block).toContain("maxWidth: 'full'");
  });
});
