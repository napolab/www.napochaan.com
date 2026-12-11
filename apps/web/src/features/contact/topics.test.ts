import { describe, expect, it } from 'vitest';

import { DEFAULT_MESSAGE_PLACEHOLDER, placeholderFor, readTopicFromSearch } from './topics';

describe('readTopicFromSearch', () => {
  it('reads a known topic', () => {
    expect(readTopicFromSearch('?topic=work')).toBe('work');
    expect(readTopicFromSearch('?a=1&topic=booking')).toBe('booking');
    expect(readTopicFromSearch('?topic=other')).toBe('other');
  });

  it('ignores missing and unknown topics', () => {
    expect(readTopicFromSearch('')).toBeUndefined();
    expect(readTopicFromSearch('?topic=evil')).toBeUndefined();
  });
});

describe('placeholderFor', () => {
  it('switches the placeholder per topic', () => {
    expect(placeholderFor('work')).toContain('ご予算感');
    expect(placeholderFor('booking')).toContain('ギャラ感');
    expect(placeholderFor(undefined)).toBe(DEFAULT_MESSAGE_PLACEHOLDER);
  });
});
