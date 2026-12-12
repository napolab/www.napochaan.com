import { describe, expect, it } from 'vitest';

import { resolveLinkPosition } from './index';

describe('resolveLinkPosition', () => {
  it.each([
    ['article_body', 'body'],
    ['related', 'related'],
    ['related-blog', 'related'],
    ['contact_cta', 'cta'],
    ['booking_cta', 'cta'],
    ['adjacent_nav', 'prev_next'],
    ['header', 'header'],
    ['footer', 'footer'],
  ])('maps %s to %s', (location, position) => {
    expect(resolveLinkPosition(location)).toBe(position);
  });

  it('returns undefined for regions without a position', () => {
    expect(resolveLinkPosition('home_hero')).toBeUndefined();
    expect(resolveLinkPosition('toString')).toBeUndefined();
  });
});
