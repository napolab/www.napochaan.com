import { describe, expect, it } from 'vitest';

import { buildSitemap } from './index';

import type { Post } from '../../../features/blog/post';
import type { NewsItem } from '../../../features/news/news-item';
import type { WorkRow } from '../../../features/works/work-row';

const baseUrl = 'https://www.napochaan.com';

const news: readonly NewsItem[] = [{ id: 'n1', slug: 'news-one', date: '2026-06-01', category: 'release', title: 'News One' }];
const blog: readonly Post[] = [{ id: 'b1', slug: 'blog-one', index: '01', title: 'Blog One', readMin: 3, date: '2026-05-01', excerpt: 'x' }];
const works: readonly WorkRow[] = [
  { id: 'w1', slug: 'work-one', no: '01', title: 'Work One', type: 'DJ', year: 2026, date: '2026-04-01' },
  { id: 'w2', slug: 'work-two', no: '02', title: 'Work Two', type: 'VJ', year: 2025 },
];

describe('buildSitemap', () => {
  it('includes the home url with the highest priority', () => {
    const entries = buildSitemap({ baseUrl, news, blog, works });
    const home = entries.find((entry) => entry.url === baseUrl);
    expect(home).toBeDefined();
    expect(home?.priority).toBe(1);
  });

  it('includes all the static content pages', () => {
    const entries = buildSitemap({ baseUrl, news, blog, works });
    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain(`${baseUrl}/about`);
    expect(urls).toContain(`${baseUrl}/works`);
    expect(urls).toContain(`${baseUrl}/news`);
    expect(urls).toContain(`${baseUrl}/blog`);
    expect(urls).toContain(`${baseUrl}/log`);
    expect(urls).toContain(`${baseUrl}/gallery`);
    expect(urls).toContain(`${baseUrl}/contact`);
    expect(urls).toContain(`${baseUrl}/colophon`);
    expect(urls).toContain(`${baseUrl}/privacy`);
  });

  it('includes dynamic detail pages for news, blog, and works', () => {
    const entries = buildSitemap({ baseUrl, news, blog, works });
    const urls = entries.map((entry) => entry.url);
    expect(urls).toContain(`${baseUrl}/news/news-one`);
    expect(urls).toContain(`${baseUrl}/blog/blog-one`);
    expect(urls).toContain(`${baseUrl}/works/work-one`);
    expect(urls).toContain(`${baseUrl}/works/work-two`);
  });

  it('excludes external-link news (items with a url) from detail entries', () => {
    const newsWithExternal: readonly NewsItem[] = [
      { id: 'n1', slug: 'news-one', date: '2026-06-01', category: 'release', title: 'News One' },
      { id: 'n2', slug: 'news-ext', date: '2026-06-02', category: 'release', title: 'News Ext', url: 'https://example.com' },
    ];
    const urls = buildSitemap({ baseUrl, news: newsWithExternal, blog, works }).map((entry) => entry.url);
    expect(urls).toContain(`${baseUrl}/news/news-one`);
    expect(urls).not.toContain(`${baseUrl}/news/news-ext`);
  });

  it('never emits preview, admin, or api urls', () => {
    const entries = buildSitemap({ baseUrl, news, blog, works });
    const urls = entries.map((entry) => entry.url);
    for (const url of urls) {
      expect(url).not.toContain('/preview');
      expect(url).not.toContain('/admin');
      expect(url).not.toContain('/api');
      expect(url).not.toContain('rss.xml');
    }
  });

  it('sets lastModified as a W3C datetime from updatedAt', () => {
    const withUpdated = [{ ...news[0]!, updatedAt: '2026-06-03T12:34:56.789Z' }];
    const entries = buildSitemap({ baseUrl, news: withUpdated, blog, works });
    const detail = entries.find((entry) => entry.url === `${baseUrl}/news/news-one`);
    expect(detail?.lastModified).toBe('2026-06-03T12:34:56Z');
  });

  it('normalizes an offset updatedAt to UTC', () => {
    const withUpdated = [{ ...blog[0]!, updatedAt: '2026-05-02T09:00:00+09:00' }];
    const entries = buildSitemap({ baseUrl, news, blog: withUpdated, works });
    const detail = entries.find((entry) => entry.url === `${baseUrl}/blog/blog-one`);
    expect(detail?.lastModified).toBe('2026-05-02T00:00:00Z');
  });

  it('omits lastModified when updatedAt is absent or invalid, and for static pages', () => {
    const invalid = [{ ...news[0]!, updatedAt: 'not-a-date' }];
    const entries = buildSitemap({ baseUrl, news: invalid, blog, works });
    expect(entries.find((entry) => entry.url === `${baseUrl}/news/news-one`)?.lastModified).toBeUndefined();
    expect(entries.find((entry) => entry.url === `${baseUrl}/about`)?.lastModified).toBeUndefined();
  });

  it('omits lastModified for a work without a date', () => {
    const entries = buildSitemap({ baseUrl, news, blog, works });
    const detail = entries.find((entry) => entry.url === `${baseUrl}/works/work-two`);
    expect(detail?.lastModified).toBeUndefined();
  });

  it('emits only the static pages when data is empty', () => {
    const entries = buildSitemap({ baseUrl, news: [], blog: [], works: [] });
    expect(entries).toHaveLength(10);
    expect(entries.map((entry) => entry.url)).toContain(baseUrl);
  });
});

describe('buildSitemap — collection lastmod', () => {
  const entry = (entries: ReturnType<typeof buildSitemap>, path: string) => entries.find((e) => e.url === `${baseUrl}${path}`);

  it('stamps /works, /blog, /news with their newest item and home with the newest overall', () => {
    const entries = buildSitemap({
      baseUrl,
      news: [{ ...news[0]!, updatedAt: '2026-06-02T10:00:00Z' }],
      blog: [
        { ...blog[0]!, updatedAt: '2026-05-03T00:00:00Z' },
        { ...blog[0]!, id: 'b2', slug: 'blog-two', updatedAt: '2026-05-09T00:00:00Z' },
      ],
      works: [{ ...works[0]!, updatedAt: '2026-04-02T00:00:00Z' }],
    });
    expect(entry(entries, '/works')?.lastModified).toBe('2026-04-02T00:00:00Z');
    expect(entry(entries, '/blog')?.lastModified).toBe('2026-05-09T00:00:00Z');
    expect(entry(entries, '/news')?.lastModified).toBe('2026-06-02T10:00:00Z');
    expect(entry(entries, '')?.lastModified).toBe('2026-06-02T10:00:00Z');
  });

  it('leaves gallery, log and the other static pages without lastmod, and empty collections too', () => {
    const entries = buildSitemap({ baseUrl, news: [], blog: [], works: [] });
    for (const path of ['', '/works', '/blog', '/news', '/gallery', '/log', '/about', '/contact', '/privacy', '/colophon']) {
      expect(entry(entries, path)).not.toHaveProperty('lastModified');
    }
  });
});
