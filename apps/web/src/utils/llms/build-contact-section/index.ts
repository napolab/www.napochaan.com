import { isExternalNews } from '../../../features/news/lib/is-external-news';

import type { NewsItem } from '../../../features/news/news-item';

const BOOKING_SLUG = 'dj-vj-booking';

const hasInternalBooking = (news: readonly NewsItem[]): boolean => news.some((item) => item.slug === BOOKING_SLUG && !isExternalNews(item));

// Shared `## Contact` section of llms.txt / llms-full.txt. The booking link is emitted only
// when the news item is published and has an internal detail page. Pure.
export const buildContactSection = (baseUrl: string, news: readonly NewsItem[]): string => {
  const lines = ['## Contact', `- [contact](${baseUrl}/contact): 制作の相談・お問い合わせフォーム`];
  if (!hasInternalBooking(news)) return lines.join('\n');

  return [...lines, `- [DJ・VJ の出演依頼](${baseUrl}/news/${BOOKING_SLUG}): DJ・VJ の出演依頼について`].join('\n');
};
