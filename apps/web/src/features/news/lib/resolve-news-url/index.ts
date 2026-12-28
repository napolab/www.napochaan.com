import { isExternalNews } from '../is-external-news';

import type { NewsItem } from '../../news-item';

// The URL a news item should be listed under for crawlers (llms.txt / llms-full.txt).
// External-link items have no `/news/{slug}` detail page (it 404s), so they resolve to
// their own `url` — a root-relative one is made absolute against `origin`. Pure.
export const resolveNewsURL = (item: NewsItem, origin: string): string => {
  if (!isExternalNews(item)) return `${origin}/news/${item.slug}`;
  const url = item.url ?? '';
  if (url.startsWith('/')) return `${origin}${url}`;

  return url;
};
