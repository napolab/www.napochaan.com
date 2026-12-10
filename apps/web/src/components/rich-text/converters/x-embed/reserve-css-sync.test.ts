import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { X_EMBED_MAX_WIDTH_PX, X_EMBED_MEDIA_INSET_PX, X_EMBED_MID_MIN_WIDTH_PX, X_EMBED_NARROW_MIN_WIDTH_PX, X_EMBED_WIDE_MIN_WIDTH_PX } from '@utils/x-embed/reserve';

import { X_EMBED_RESERVE_ATTRIBUTE, X_EMBED_RESERVE_PROPERTIES } from './reserve-style';

// The reserved-height formula lives twice: as TS (@utils/x-embed/reserve xEmbedReserveAt,
// what the calibration test checks) and as CSS in ./styles.css.ts (what the browser
// applies). Panda extracts css() statically, so the CSS side holds literals; this test
// reads that source and fails if either side changes without the other
// (.claude/rules/cross-module-sync-test.md).
const source = readFileSync(join(import.meta.dirname, 'styles.css.ts'), 'utf-8');

describe('x-embed reserve: styles.css.ts ↔ @utils/x-embed/reserve', () => {
  it('caps the widget width and insets the media like xEmbedReserveAt', () => {
    expect(source).toContain(`'calc(var(--x-embed-fixed) + (min(100cqi, ${X_EMBED_MAX_WIDTH_PX}px) - ${X_EMBED_MEDIA_INSET_PX}px) * var(${X_EMBED_RESERVE_PROPERTIES.mediaRatio}))'`);
  });

  // widgets.js caps the post at this width and centers it; the CSS pre-sets it so the
  // post's outer box does not jump sideways from full width to centered.
  it('pre-sets the widget max-width at the width the formula caps at', () => {
    expect(source).toContain(`maxWidth: '[${X_EMBED_MAX_WIDTH_PX}px]'`);
  });

  it('switches buckets at the same box widths as xEmbedBucketOf', () => {
    expect(source).toContain(`'@container (width < ${X_EMBED_NARROW_MIN_WIDTH_PX}px)': { '--x-embed-fixed': 'var(${X_EMBED_RESERVE_PROPERTIES.phone})' }`);
    expect(source).toContain(`'@container (${X_EMBED_NARROW_MIN_WIDTH_PX}px <= width < ${X_EMBED_MID_MIN_WIDTH_PX}px)': { '--x-embed-fixed': 'var(${X_EMBED_RESERVE_PROPERTIES.narrow})' }`);
    expect(source).toContain(`'@container (${X_EMBED_MID_MIN_WIDTH_PX}px <= width < ${X_EMBED_WIDE_MIN_WIDTH_PX}px)': { '--x-embed-fixed': 'var(${X_EMBED_RESERVE_PROPERTIES.mid})' }`);
    expect(source).toContain(`'@container (width >= ${X_EMBED_WIDE_MIN_WIDTH_PX}px)': { '--x-embed-fixed': 'var(${X_EMBED_RESERVE_PROPERTIES.wide})' }`);
  });

  it('applies the reserve under the marker x-embed.astro writes', () => {
    expect(source).toContain(`'[${X_EMBED_RESERVE_ATTRIBUTE}] &': {`);
  });
});
