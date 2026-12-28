import { describe, expect, it } from 'vitest';

import { adjacentNews } from './index';

import type { NewsItem } from '../../news-item';

// Deliberately out of date order so the helper must sort before pairing.
const news: readonly NewsItem[] = [
  { id: '2', slug: 'news-2', date: '2026-05-23', category: 'live', title: 'b' },
  { id: '1', slug: 'news-1', date: '2026-06-05', category: 'site', title: 'a' },
  { id: '3', slug: 'news-3', date: '2026-04-04', category: 'blog', title: 'c' },
];

describe('adjacentNews', () => {
  it('pairs a middle item with its newer (prev) and older (next) neighbours', () => {
    const { prev, next } = adjacentNews(news, 'news-2');

    expect(prev?.slug).toBe('news-1');
    expect(next?.slug).toBe('news-3');
  });

  it('has no prev at the newest item', () => {
    const { prev, next } = adjacentNews(news, 'news-1');

    expect(prev).toBeUndefined();
    expect(next?.slug).toBe('news-2');
  });

  it('has no next at the oldest item', () => {
    const { prev, next } = adjacentNews(news, 'news-3');

    expect(prev?.slug).toBe('news-2');
    expect(next).toBeUndefined();
  });

  it('returns both undefined when the slug is absent', () => {
    const { prev, next } = adjacentNews(news, 'news-99');

    expect(prev).toBeUndefined();
    expect(next).toBeUndefined();
  });

  it('returns both undefined for an empty list', () => {
    const { prev, next } = adjacentNews([], 'news-1');

    expect(prev).toBeUndefined();
    expect(next).toBeUndefined();
  });

  describe('external-link items (no detail page)', () => {
    const mixed: readonly NewsItem[] = [
      { id: '1', slug: 'n-1', date: '2026-06-05', category: 'site', title: 'a' },
      { id: '2', slug: 'n-ext', date: '2026-05-23', category: 'live', title: 'ext', url: 'https://example.com' },
      { id: '3', slug: 'n-3', date: '2026-04-04', category: 'blog', title: 'c' },
    ];

    it('skips an external item as a neighbour', () => {
      expect(adjacentNews(mixed, 'n-1')).toEqual({ prev: undefined, next: mixed[2] });
      expect(adjacentNews(mixed, 'n-3')).toEqual({ prev: mixed[0], next: undefined });
    });

    it('still pairs an external target with the internal neighbours (draft preview)', () => {
      const { prev, next } = adjacentNews(mixed, 'n-ext');

      expect(prev?.slug).toBe('n-1');
      expect(next?.slug).toBe('n-3');
    });
  });
});
