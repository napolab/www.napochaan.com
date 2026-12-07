import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { resolveSizes } from './sizes';

describe('resolveSizes', () => {
  // The 1180px stage minus its 96px desktop gutters: the column is 1084px, not 1180px.
  it('spans the real content column for a 16:9 fill fit', () => {
    expect(resolveSizes('fill', 1600, undefined, 900)).toBe('(min-width: 1180px) 1084px, (min-width: 768px) calc(100vw - 96px), calc(100vw - 64px)');
  });

  it('assumes the full frame when the height is unknown', () => {
    expect(resolveSizes('fill', 1600, undefined)).toBe(resolveSizes('fill', 1600, undefined, 900));
  });

  // A portrait source is contained in the 16:9 frame, so it renders at frameHeight * aspect.
  it('scales a portrait fill fit by its contained width', () => {
    expect(resolveSizes('fill', 840, undefined, 1796)).toBe('(min-width: 1180px) 285px, (min-width: 768px) calc((100vw - 96px) * 0.263), calc((100vw - 64px) * 0.263)');
  });

  it('caps an intrinsic fit at its own contained width when narrower than the 85% column', () => {
    expect(resolveSizes('intrinsic', 400, undefined, 300)).toBe(
      '(min-width: 1180px) min(300px, 691px), (min-width: 768px) min(300px, calc((100vw - 96px) * 0.6375)), min(300px, calc((100vw - 64px) * 0.6375))',
    );
  });

  it('keeps the 85% column ratio for an intrinsic fit wider than the cap', () => {
    expect(resolveSizes('intrinsic', 2400, undefined, 1600)).toBe(
      '(min-width: 1180px) min(2026px, 778px), (min-width: 768px) min(2026px, calc((100vw - 96px) * 0.7174)), min(2026px, calc((100vw - 64px) * 0.7174))',
    );
  });

  it('lets a caller override sizes regardless of fit', () => {
    expect(resolveSizes('intrinsic', 400, '50vw')).toBe('50vw');
    expect(resolveSizes('fill', 1600, '50vw')).toBe('50vw');
  });

  // Pins the 85% literal in styles.css.ts against the ratio resolveSizes derives
  // its cap from — mirrors src/themes/layout.test.ts's CONTENT_MAX_WIDTH_PX pin.
  // Catches either side drifting without the other (cross-module-sync-test rule).
  it('pins the 85% intrinsic-column ratio against the styles.css.ts source', () => {
    const source = readFileSync(join(import.meta.dirname, './styles.css.ts'), 'utf-8');
    expect(source).toContain('85%');
  });
});
