import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { TITLE_JP_VAR } from './font-vars';
import { tokens } from './tokens';

// The web fonts load async (the Typekit faces digibop / config-mono-vf, and the
// self-hosted M PLUS 1 / Zen Kaku Gothic New subsets), so until they resolve the token
// stacks paint a local fallback. Each stack names a metric-matched
// "<family> Fallback" @font-face declared in global.css (render-blocking, local()
// sources only), so the swap does not reflow the page (CLS). global.css is plain CSS
// and cannot import the token, so this test reads its source and asserts both sides.
const globalCSS = readFileSync(path.join(import.meta.dirname, 'global.css'), 'utf-8');

const fontFaceBlocks = (family: string): string[] => [...globalCSS.matchAll(/@font-face\s*{([^}]*)}/g)].map(([, body = '']) => body).filter((body) => body.includes(`font-family: '${family}'`));

const localSources = (block: string): string[] => [...block.matchAll(/local\('([^']+)'\)/g)].map(([, name = '']) => name);

describe('metric-matched fallbacks for the async web fonts', () => {
  it('puts each fallback right after its web font in the token stack', () => {
    expect(tokens.fonts.display.value).toMatch(/^"digibop", "digibop Fallback",/);
    expect(tokens.fonts.mono.value).toMatch(/^"config-mono-vf", "config-mono-vf Fallback",/);
  });

  // local('Courier New') alone misses Linux / ChromeOS (fontconfig aliases do not
  // satisfy local()), where the band fell back to ui-monospace and shifted on swap.
  it('backs the mono fallback with Courier New and its metric-compatible clones', () => {
    const [block] = fontFaceBlocks('config-mono-vf Fallback');
    if (block === undefined) throw new Error('config-mono-vf Fallback @font-face is missing from global.css');
    expect(localSources(block)).toEqual(expect.arrayContaining(['Courier New', 'Liberation Mono', 'Cousine']));
  });

  // The hero wordmark is italic digibop, so both styles need a face: an italic
  // request would otherwise skip the family and land on system-ui.
  it('declares a normal and an italic digibop fallback on Arial and its clones', () => {
    const blocks = fontFaceBlocks('digibop Fallback');
    const italic = blocks.filter((block) => /font-style:\s*italic/.test(block));
    const normal = blocks.filter((block) => !/font-style:\s*italic/.test(block));
    expect(normal).toHaveLength(1);
    expect(italic).toHaveLength(1);
    expect(localSources(normal[0] ?? '')).toEqual(expect.arrayContaining(['Arial', 'Liberation Sans', 'Arimo']));
    expect(localSources(italic[0] ?? '')).toEqual(expect.arrayContaining(['Arial Italic', 'Liberation Sans Italic', 'Arimo Italic']));
    for (const block of blocks) {
      expect(block).toMatch(/size-adjust:\s*102%/);
      expect(block).toMatch(/ascent-override:/);
      expect(block).toMatch(/descent-override:/);
      expect(block).toMatch(/line-gap-override:\s*0%/);
    }
  });

  it('puts a Basic-Latin-only metric-matched Arial fallback right after the body web font', () => {
    expect(tokens.fonts.body.value).toMatch(/^var\(--font-mplus1\), "M PLUS 1 Fallback",/);
    const [block] = fontFaceBlocks('M PLUS 1 Fallback');
    if (block === undefined) throw new Error('M PLUS 1 Fallback @font-face is missing from global.css');
    expect(localSources(block)).toEqual(expect.arrayContaining(['Arial', 'Liberation Sans', 'Arimo']));
    // Japanese is full-width in both faces: scaling it would itself cause a shift.
    expect(block).toMatch(/unicode-range:\s*U\+0020-007E/);
    expect(block).toMatch(/size-adjust:\s*111%/);
  });

  it('puts a vertical-metric-matched Japanese gothic fallback right after the title web font', () => {
    expect(tokens.fonts.titleJP.value).toBe(`var(${TITLE_JP_VAR}), "Zen Kaku Gothic New Fallback", sans-serif`);
    const [block] = fontFaceBlocks('Zen Kaku Gothic New Fallback');
    if (block === undefined) throw new Error('Zen Kaku Gothic New Fallback @font-face is missing from global.css');
    expect(localSources(block)).toEqual(['HiraginoSans-W5', 'Hiragino Sans W5', 'YuGothic-Medium', 'Yu Gothic Medium', 'NotoSansCJKjp-Medium', 'Noto Sans CJK JP Medium']);
    expect(block).toMatch(/ascent-override:\s*116%/);
    expect(block).toMatch(/descent-override:\s*28\.8%/);
    expect(block).toMatch(/line-gap-override:\s*0%/);
    // Japanese is 1em in both faces: only the vertical metrics differ.
    expect(block).not.toMatch(/size-adjust/);
  });

  it('keeps the fallbacks local-only (global.css is render-blocking)', () => {
    const blocks = [...fontFaceBlocks('digibop Fallback'), ...fontFaceBlocks('config-mono-vf Fallback'), ...fontFaceBlocks('M PLUS 1 Fallback'), ...fontFaceBlocks('Zen Kaku Gothic New Fallback')];
    expect(blocks).toHaveLength(5);
    for (const block of blocks) {
      expect(block).not.toMatch(/url\(/);
    }
  });
});
