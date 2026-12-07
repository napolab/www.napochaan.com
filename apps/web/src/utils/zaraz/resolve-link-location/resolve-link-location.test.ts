import { describe, expect, it } from 'vitest';

import { resolveLinkLocation } from './index';

const region = (value: string | null) => ({ getAttribute: () => value });

describe('resolveLinkLocation', () => {
  it('returns the nearest region name', () => {
    const target = { closest: (selector: string) => (selector === '[data-link-location]' ? region('footer') : null) };
    expect(resolveLinkLocation(target as unknown as EventTarget)).toBe('footer');
  });

  it('falls back to other outside any region', () => {
    expect(resolveLinkLocation({ closest: () => null } as unknown as EventTarget)).toBe('other');
  });

  it('falls back to other for an empty value', () => {
    expect(resolveLinkLocation({ closest: () => region('') } as unknown as EventTarget)).toBe('other');
  });

  it('falls back to other when the target is not an element (document, null)', () => {
    expect(resolveLinkLocation(null)).toBe('other');
    expect(resolveLinkLocation({} as EventTarget)).toBe('other');
  });
});
