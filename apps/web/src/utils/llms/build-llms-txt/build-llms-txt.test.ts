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
});
