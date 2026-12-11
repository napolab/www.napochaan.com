// Which closing CTA a detail page gets: DJ / VJ / live-performance posts point at the
// booking announcement first; everything else (web dev, design, works) at /contact.
// `general` is not resolved from content: /about passes it explicitly.
export type CtaVariant = 'booking' | 'work' | 'general';

type Subject = {
  slug: string;
  title?: string;
  tags?: readonly string[];
};

// Lowercase ASCII keywords match as substrings of slug / title / tags; Japanese ones
// match the title / tags verbatim.
const BOOKING_KEYWORDS = ['dj', 'vj', 'vrchat', 'obs', 'midi', 'resolume', 'ableton', 'ブッキング', 'ライブ', 'クラブ', 'パフォーマンス', '出演'] as const;

const WORD_BOUNDARY_KEYWORDS: ReadonlySet<string> = new Set(['dj', 'vj', 'obs', 'midi']);

const matchesKeyword = (haystack: string, keyword: string): boolean => {
  if (!WORD_BOUNDARY_KEYWORDS.has(keyword)) return haystack.includes(keyword);
  // Short ASCII keywords only count as whole tokens ("obs" must not match "observer").
  return new RegExp(`(^|[^a-z0-9])${keyword}($|[^a-z0-9])`).test(haystack);
};

export const resolveCtaVariant = ({ slug, title = '', tags = [] }: Subject): Exclude<CtaVariant, 'general'> => {
  const haystack = [slug, title, ...tags].join(' ').toLowerCase();
  return BOOKING_KEYWORDS.some((keyword) => matchesKeyword(haystack, keyword)) ? 'booking' : 'work';
};
