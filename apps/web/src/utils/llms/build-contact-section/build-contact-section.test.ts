import { describe, expect, it } from 'vitest';

import { buildContactSection } from './index';

import type { NewsItem } from '../../../features/news/news-item';

const baseUrl = 'https://www.napochaan.com';
const booking: NewsItem = { id: 'n1', slug: 'dj-vj-booking', date: '2026-01-01', category: 'info', title: 'DJ・VJ 出演依頼' };

describe('buildContactSection', () => {
  it('links /contact and the booking news when it is a published internal item', () => {
    const text = buildContactSection(baseUrl, [booking]);

    expect(text).toContain('## Contact');
    expect(text).toContain(`(${baseUrl}/contact)`);
    expect(text).toContain(`(${baseUrl}/news/dj-vj-booking)`);
  });

  it('omits the booking link when the news item is not published', () => {
    const text = buildContactSection(baseUrl, []);

    expect(text).toContain(`(${baseUrl}/contact)`);
    expect(text).not.toContain('dj-vj-booking');
  });

  it('omits the booking link when it points off-site (no internal detail page)', () => {
    const text = buildContactSection(baseUrl, [{ ...booking, url: 'https://example.com/x' }]);

    expect(text).not.toContain('dj-vj-booking');
  });
});
