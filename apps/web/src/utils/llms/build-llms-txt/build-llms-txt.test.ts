import { describe, expect, it } from 'vitest';

import { buildLLMsTxt } from './index';

import type { Profile } from '../../../features/about/profile';
import type { Post } from '../../../features/blog/post';
import type { NewsItem } from '../../../features/news/news-item';
import type { WorkRow } from '../../../features/works/work-row';

const baseUrl = 'https://www.napochaan.com';

const news: readonly NewsItem[] = [{ id: 'n1', slug: 'news-headline', date: '2026-06-01', category: 'release', title: 'News Headline' }];
const blog: readonly Post[] = [{ id: 'b1', slug: 'blog-headline', index: '01', title: 'Blog Headline', readMin: 3, date: '2026-05-01', excerpt: 'an excerpt' }];
const works: readonly WorkRow[] = [{ id: 'w1', slug: 'work-headline', no: '01', title: 'Work Headline', type: 'DJ', year: 2026, date: '2026-04-01' }];
const profile: Profile = {
  name: 'napochaan',
  aka: 'naporitan',
  now: 'engineer',
  team: 'Booth2Booth',
  tagline: 'a one-line tagline',
  love: [],
  skillGroups: [],
  contacts: [],
};

describe('buildLLMsTxt', () => {
  it('starts with the napochaan H1 and a blockquote summary', () => {
    const text = buildLLMsTxt({ baseUrl, news, blog, works, profile });
    const [firstLine] = text.split('\n');
    expect(firstLine).toBe('# napochaan');
    expect(text).toContain('> a one-line tagline');
  });

  it('falls back to a sensible summary without a profile', () => {
    const text = buildLLMsTxt({ baseUrl, news, blog, works, profile: undefined });
    expect(text).toContain('# napochaan');
    expect(text).toMatch(/^> .+/m);
  });

  it('lists contact, the full-archive links, and links booking only when published', () => {
    const booking: NewsItem = { id: 'n2', slug: 'dj-vj-booking', date: '2026-01-01', category: 'info', title: 'booking' };
    const text = buildLLMsTxt({ baseUrl, news: [...news, booking], blog, works, profile });
    expect(text).toContain(`(${baseUrl}/contact)`);
    expect(text).toContain(`(${baseUrl}/news/dj-vj-booking)`);
    for (const path of ['/works', '/blog', '/gallery', '/llms-full.txt']) expect(text).toContain(`(${baseUrl}${path})`);
    expect(buildLLMsTxt({ baseUrl, news, blog, works, profile })).not.toContain('dj-vj-booking');
    expect(text).not.toContain('cannelloni');
  });

  it('includes section headers', () => {
    const text = buildLLMsTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain('## About');
    expect(text).toContain('## Works');
    expect(text).toContain('## News');
    expect(text).toContain('## Blog');
    expect(text).toContain('## Feeds');
  });

  it('renders absolute markdown bullet links for each entry', () => {
    const text = buildLLMsTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain(`- [News Headline](${baseUrl}/news/news-headline)`);
    expect(text).toContain(`- [Blog Headline](${baseUrl}/blog/blog-headline)`);
    expect(text).toContain(`- [Work Headline](${baseUrl}/works/work-headline)`);
  });

  it('links the privacy policy in the About section', () => {
    const text = buildLLMsTxt({ baseUrl, news, blog, works, profile });
    const about = text.slice(text.indexOf('## About'), text.indexOf('## Works'));
    expect(about).toContain(
      `- [privacy policy](${baseUrl}/privacy): napochaan.com のプライバシーポリシー。お問い合わせフォームで受け取る情報と使いみち、利用している外部サービス(Cloudflare Turnstile・Resend・Discord・Cloudflare Web Analytics・Google アナリティクス)、Cookie とオプトアウトについて。`,
    );
  });

  it('links the three rss feeds in the Feeds section', () => {
    const text = buildLLMsTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain(`${baseUrl}/news/rss.xml`);
    expect(text).toContain(`${baseUrl}/blog/rss.xml`);
    expect(text).toContain(`${baseUrl}/works/rss.xml`);
  });

  it('enriches the summary with who napochaan is, keeping the tagline first', () => {
    const text = buildLLMsTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain('> a one-line tagline DJ・VJ・グラフィック・Web 開発を行う napochaan（naporitan）の個人サイト。');
  });

  it('links external news to their own url and never to a 404 detail page', () => {
    const external: readonly NewsItem[] = [
      { id: 'n2', slug: 'ext', date: '2026-06-02', category: 'release', title: 'External', url: 'https://example.com/x' },
      { id: 'n3', slug: 'rel', date: '2026-06-03', category: 'info', title: 'Relative', url: '/works' },
    ];
    const text = buildLLMsTxt({ baseUrl, news: [...external, ...news], blog, works, profile });
    expect(text).toContain('- [External](https://example.com/x)');
    expect(text).toContain(`- [Relative](${baseUrl}/works)`);
    expect(text).not.toContain(`${baseUrl}/news/ext`);
    expect(text).not.toContain(`${baseUrl}/news/rel`);
    expect(text).toContain(`- [News Headline](${baseUrl}/news/news-headline)`);
  });

  it('adds the work description folded to one line', () => {
    const described: readonly WorkRow[] = [{ ...works[0]!, description: 'line one\nline two' }];
    const text = buildLLMsTxt({ baseUrl, news, blog, works: described, profile });
    expect(text).toContain(`- [Work Headline](${baseUrl}/works/work-headline): DJ · 2026 — line one line two`);
  });

  it('lists up to 20 works', () => {
    const many: readonly WorkRow[] = Array.from({ length: 25 }, (_, i) => ({ ...works[0]!, id: `w${i}`, slug: `w-${i}`, title: `Work ${i}` }));
    const text = buildLLMsTxt({ baseUrl, news, blog, works: many, profile });
    expect(text).toContain('[Work 19]');
    expect(text).not.toContain('[Work 20]');
  });
});
