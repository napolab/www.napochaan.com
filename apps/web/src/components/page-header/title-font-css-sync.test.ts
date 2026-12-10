import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { TITLE_FONT_ATTRIBUTE, TITLE_FONT_READY } from './title-font-swap';

// The tight title paints the fallback-only stack until <title-font-swap> marks it
// ready, so the Zen Kaku subsets swap in together (./title-font-swap). Panda extracts
// css() statically, so styles.css.ts holds the marker as a literal; this test reads
// the source and fails if the element's marker and the selector drift apart
// (.claude/rules/cross-module-sync-test.md).
const source = readFileSync(join(import.meta.dirname, 'styles.css.ts'), 'utf-8');

describe('page-header title font: styles.css.ts ↔ title-font-swap', () => {
  it('paints the tight title in the fallback-only stack by default', () => {
    expect(source).toMatch(/'&\[data-tracking="tight"\]': \{[^}]*fontFamily: 'titleJPFallback'/);
  });

  it('switches to the full titleJP stack under the ready marker the element sets', () => {
    expect(source).toContain(`'&[data-tracking="tight"][${TITLE_FONT_ATTRIBUTE}="${TITLE_FONT_READY}"]': { fontFamily: 'titleJP' }`);
  });

  it('keeps the full titleJP stack for visitors without JS', () => {
    expect(source).toContain(`'@media (scripting: none)': { '&[data-tracking="tight"]': { fontFamily: 'titleJP' } }`);
  });
});
