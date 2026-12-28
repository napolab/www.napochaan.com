import { describe, expect, it } from 'vitest';

import { resolveNewsURL } from './index';

import type { NewsItem } from '../../news-item';

const origin = 'https://napochaan.com';
const base: NewsItem = { id: 'n1', slug: 'hello', date: '2026-06-01', category: 'info', title: 'Hello' };

describe('resolveNewsURL', () => {
  it('points an internal item at its detail page', () => {
    expect(resolveNewsURL(base, origin)).toBe(`${origin}/news/hello`);
  });

  it('uses an external url as-is', () => {
    expect(resolveNewsURL({ ...base, url: 'https://example.com/x' }, origin)).toBe('https://example.com/x');
  });

  it('absolutizes a root-relative url against the origin', () => {
    expect(resolveNewsURL({ ...base, url: '/works' }, origin)).toBe(`${origin}/works`);
  });
});
