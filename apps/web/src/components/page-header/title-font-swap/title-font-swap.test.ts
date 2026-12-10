import { describe, expect, it } from 'vitest';

import { isFamilyRegistered, titleFontOf, titleFontStepOf } from './index';

describe('titleFontStepOf', () => {
  it('waits while the @font-face rules are not registered yet, whatever check() says', () => {
    // An unregistered family has nothing to load, so check() reports true then.
    expect(titleFontStepOf({ registered: false, loaded: true })).toBe('wait');
    expect(titleFontStepOf({ registered: false, loaded: false })).toBe('wait');
  });

  it('marks the title ready at once when every needed face is already loaded', () => {
    expect(titleFontStepOf({ registered: true, loaded: true })).toBe('ready');
  });

  it('loads the faces first when some are missing', () => {
    expect(titleFontStepOf({ registered: true, loaded: false })).toBe('load');
  });
});

describe('isFamilyRegistered', () => {
  it('matches the family with or without the quotes a CSS-connected FontFace carries', () => {
    expect(isFamilyRegistered([{ family: '"Zen Kaku Gothic New"' }], 'Zen Kaku Gothic New')).toBe(true);
    expect(isFamilyRegistered([{ family: 'Zen Kaku Gothic New' }], 'Zen Kaku Gothic New')).toBe(true);
    expect(isFamilyRegistered([{ family: '"M PLUS 1"' }], 'Zen Kaku Gothic New')).toBe(false);
    expect(isFamilyRegistered([], 'Zen Kaku Gothic New')).toBe(false);
  });
});

describe('titleFontOf', () => {
  it('names the family at the title computed weight and size', () => {
    expect(titleFontOf({ fontWeight: '500', fontSize: '51px' }, 'Zen Kaku Gothic New')).toBe('500 51px "Zen Kaku Gothic New"');
  });
});
