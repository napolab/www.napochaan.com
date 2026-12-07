import { describe, expect, it } from 'vitest';

import { gallerySizes } from './sizes';

describe('gallerySizes', () => {
  it('maps a 2-of-6 column area to a third of the 1084px content column at the cap', () => {
    expect(gallerySizes('lead')).toBe('(min-width: 1180px) 361px, (min-width: 768px) calc((100vw - 96px) * 2 / 6), calc((100vw - 64px) * 2 / 6)');
  });

  it('maps the 4-of-6 wide area to two thirds', () => {
    expect(gallerySizes('wide')).toBe('(min-width: 1180px) 723px, (min-width: 768px) calc((100vw - 96px) * 4 / 6), calc((100vw - 64px) * 4 / 6)');
  });

  it('covers every named area', () => {
    for (const area of ['lead', 'sub', 'wide', 'square', 'column', 'inset'] as const) {
      expect(gallerySizes(area)).toMatch(/^\(min-width: 1180px\) \d+px, \(min-width: 768px\) calc\(.+\), calc\(.+\)$/);
    }
  });
});
