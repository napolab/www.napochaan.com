import { describe, expect, it } from 'vitest';

import { xEmbedReserveStyleOf } from './index';

describe('xEmbedReserveStyleOf', () => {
  it('writes the reserve as px custom properties plus a unitless media ratio', () => {
    expect(xEmbedReserveStyleOf({ fixed: { phone: 272, narrow: 253, mid: 291, wide: 267 }, mediaRatio: 0.5625 })).toBe(
      '--x-embed-fixed-phone: 272px; --x-embed-fixed-narrow: 253px; --x-embed-fixed-mid: 291px; --x-embed-fixed-wide: 267px; --x-embed-media-ratio: 0.5625',
    );
  });
});
