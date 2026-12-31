import { describe, expect, it } from 'vitest';

import { buildLLMsFullTxt } from './index';

import type { Profile } from '../../../features/about/profile';
import type { Post } from '../../../features/blog/post';
import type { NewsItem } from '../../../features/news/news-item';
import type { WorkRow } from '../../../features/works/work-row';
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

const baseUrl = 'https://www.napochaan.com';

const bodyOf = (text: string): SerializedEditorState =>
  ({
    root: {
      type: 'root',
      children: [{ type: 'paragraph', children: [{ type: 'text', text }] }],
    },
  }) as unknown as SerializedEditorState;

const news: readonly NewsItem[] = [{ id: 'n1', slug: 'news-headline', date: '2026-06-01', category: 'release', title: 'News Headline', body: bodyOf('news body text') }];
const blog: readonly Post[] = [
  {
    id: 'b1',
    slug: 'blog-headline',
    index: '01',
    title: 'Blog Headline',
    readMin: 3,
    date: '2026-05-01',
    excerpt: 'an excerpt',
    body: bodyOf('blog body text'),
  },
];
const works: readonly WorkRow[] = [{ id: 'w1', slug: 'work-headline', no: '01', title: 'Work Headline', type: 'DJ', year: 2026 }];
const profile: Profile = {
  name: 'napochaan',
  aka: 'naporitan',
  now: 'engineer',
  team: 'Booth2Booth',
  tagline: 'a one-line tagline',
  bio: bodyOf('this is the bio text'),
  philosophy: bodyOf('this is the philosophy text'),
  love: [],
  skillGroups: [],
  contacts: [],
};

describe('buildLLMsFullTxt', () => {
  it('starts with the napochaan H1', () => {
    const text = buildLLMsFullTxt({ baseUrl, news, blog, works, profile });
    const [firstLine] = text.split('\n');
    expect(firstLine).toBe('# napochaan');
  });

  it('lists contact and links booking only when published', () => {
    const booking: NewsItem = { id: 'n2', slug: 'dj-vj-booking', date: '2026-01-01', category: 'info', title: 'booking' };
    const text = buildLLMsFullTxt({ baseUrl, news: [...news, booking], blog, works, profile });
    expect(text).toContain(`(${baseUrl}/contact)`);
    expect(text).toContain(`(${baseUrl}/news/dj-vj-booking)`);
    expect(buildLLMsFullTxt({ baseUrl, news, blog, works, profile })).not.toContain('(https://www.napochaan.com/news/dj-vj-booking)');
  });

  it('includes the profile bio and philosophy text', () => {
    const text = buildLLMsFullTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain('this is the bio text');
    expect(text).toContain('this is the philosophy text');
  });

  it('includes plain-text body for news and blog entries', () => {
    const text = buildLLMsFullTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain('news body text');
    expect(text).toContain('blog body text');
  });

  it('includes absolute urls, titles, and dates for entries', () => {
    const text = buildLLMsFullTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain('News Headline');
    expect(text).toContain(`${baseUrl}/news/news-headline`);
    expect(text).toContain('2026-06-01');
    expect(text).toContain(`${baseUrl}/blog/blog-headline`);
  });

  it('includes works title, type, and year', () => {
    const text = buildLLMsFullTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain('Work Headline');
    expect(text).toContain('DJ');
    expect(text).toContain('2026');
    expect(text).toContain(`${baseUrl}/works/work-headline`);
  });

  it('renders without a profile', () => {
    const text = buildLLMsFullTxt({ baseUrl, news, blog, works, profile: undefined });
    expect(text).toContain('# napochaan');
    expect(text).toContain('News Headline');
  });

  it('includes the work description and plain-text body', () => {
    const described: readonly WorkRow[] = [{ ...works[0]!, description: 'work summary', body: bodyOf('work body text') }];
    const text = buildLLMsFullTxt({ baseUrl, news, blog, works: described, profile });
    expect(text).toContain(`DJ · 2026 · ${baseUrl}/works/work-headline\n\nwork summary\n\nwork body text`);
  });

  it('omits empty description / body for works', () => {
    const text = buildLLMsFullTxt({ baseUrl, news, blog, works, profile });
    expect(text).toContain(`### Work Headline\nDJ · 2026 · ${baseUrl}/works/work-headline\n\n## News`);
  });

  it('links external news to their own url and never to a 404 detail page', () => {
    const external: readonly NewsItem[] = [
      { id: 'n2', slug: 'ext', date: '2026-06-02', category: 'release', title: 'External', url: 'https://example.com/x' },
      { id: 'n3', slug: 'rel', date: '2026-06-03', category: 'info', title: 'Relative', url: '/works' },
    ];
    const text = buildLLMsFullTxt({ baseUrl, news: external, blog, works, profile });
    expect(text).toContain('2026-06-02 · release · https://example.com/x');
    expect(text).toContain(`2026-06-03 · info · ${baseUrl}/works`);
    expect(text).not.toContain(`${baseUrl}/news/ext`);
    expect(text).not.toContain(`${baseUrl}/news/rel`);
  });
});
