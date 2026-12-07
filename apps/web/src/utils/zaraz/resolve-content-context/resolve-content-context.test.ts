import { describe, expect, it } from 'vitest';

import { resolveContentContext } from './index';

describe('resolveContentContext', () => {
  it.each([
    ['/', 'home'],
    ['/about', 'about'],
    ['/contact', 'contact'],
    ['/privacy', 'other'],
    ['/colophon', 'other'],
    ['/nope/nope', 'other'],
  ])('%s -> %s with empty slug', (path, type) => {
    expect(resolveContentContext(path)).toEqual({ type, slug: '' });
  });

  it.each([
    ['/blog', 'blog_list'],
    ['/blog/', 'blog_list'],
    ['/blog/page/2', 'blog_list'],
    ['/news', 'news_list'],
    ['/news/page/3', 'news_list'],
    ['/works', 'works_list'],
    ['/gallery', 'gallery_list'],
    ['/log', 'log_list'],
  ])('archive %s -> %s', (path, type) => {
    expect(resolveContentContext(path)).toEqual({ type, slug: '' });
  });

  it.each([
    ['/blog/hello-world', 'blog', 'hello-world'],
    ['/news/launch/', 'news', 'launch'],
    ['/works/some-work', 'works', 'some-work'],
    ['/gallery/photo-1', 'gallery', 'photo-1'],
    ['/log/2026-01', 'log', '2026-01'],
    ['/blog/%E6%97%A5%E6%9C%AC%E8%AA%9E', 'blog', '日本語'],
  ])('detail %s -> %s / %s', (path, type, slug) => {
    expect(resolveContentContext(path)).toEqual({ type, slug });
  });

  it('keeps a malformed escape as-is instead of throwing', () => {
    expect(resolveContentContext('/blog/%E0%A4%A')).toEqual({ type: 'blog', slug: '%E0%A4%A' });
  });

  it('treats draft preview frames as other', () => {
    expect(resolveContentContext('/blog/preview/12')).toEqual({ type: 'other', slug: '' });
  });
});
