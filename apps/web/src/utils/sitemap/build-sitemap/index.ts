import { dayjs } from '@utils/dayjs';

import type { Post } from '../../../features/blog/post';
import type { NewsItem } from '../../../features/news/news-item';
import type { WorkRow } from '../../../features/works/work-row';
import type { Sitemap, SitemapEntry } from '../types';

type BuildSitemapArgs = {
  baseUrl: string;
  news: readonly NewsItem[];
  blog: readonly Post[];
  works: readonly WorkRow[];
};

// Every public static page. Preview/admin/api routes are never listed here.
// The home page sorts first with the highest priority.
const STATIC_PATHS = ['', '/about', '/works', '/news', '/blog', '/log', '/gallery', '/contact', '/colophon', '/privacy'] as const;

// Normalizes the CMS `updatedAt` to a W3C datetime (UTC, second precision) for
// <lastmod>. Undefined when absent/unparseable so the entry omits the field
// rather than carrying a made-up value.
const toLastModified = (updatedAt?: string): string | undefined => {
  if (updatedAt === undefined) return undefined;
  const parsed = dayjs(updatedAt);
  if (!parsed.isValid()) return undefined;

  return parsed.utc().format('YYYY-MM-DDTHH:mm:ss[Z]');
};

const toStaticEntry = (baseUrl: string, path: string): SitemapEntry => ({
  url: `${baseUrl}${path}`,
  changeFrequency: 'weekly',
  priority: path === '' ? 1 : 0.8,
});

const toDetailEntry = (url: string, updatedAt?: string): SitemapEntry => {
  const lastModified = toLastModified(updatedAt);
  if (lastModified === undefined) {
    return { url, changeFrequency: 'monthly', priority: 0.6 };
  }

  return { url, lastModified, changeFrequency: 'monthly', priority: 0.6 };
};

export const buildSitemap = ({ baseUrl, news, blog, works }: BuildSitemapArgs): Sitemap => {
  const staticEntries = STATIC_PATHS.map((path) => toStaticEntry(baseUrl, path));
  // External-link news (a `url` is set) has no internal detail page — the detail
  // route 404s for it (see is-external-news) — so it must not appear in the sitemap.
  const newsEntries = news.filter((item) => item.url === undefined).map((item) => toDetailEntry(`${baseUrl}/news/${item.slug}`, item.updatedAt));
  const blogEntries = blog.map((post) => toDetailEntry(`${baseUrl}/blog/${post.slug}`, post.updatedAt));
  const worksEntries = works.map((work) => toDetailEntry(`${baseUrl}/works/${work.slug}`, work.updatedAt));

  return [...staticEntries, ...newsEntries, ...blogEntries, ...worksEntries];
};
