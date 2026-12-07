// Maps a pathname to the `content_type` / `content_slug` pair sent to Zaraz (GA4 custom
// dimensions). Pure: the 404 case is decided by the caller (the route knows it rendered
// the not-found screen; the URL alone cannot tell).
export type ContentType = 'home' | 'about' | 'contact' | 'blog' | 'blog_list' | 'news' | 'news_list' | 'works' | 'works_list' | 'gallery' | 'gallery_list' | 'log' | 'log_list' | 'not_found' | 'other';

export type ContentContext = { type: ContentType; slug: string };

const SECTIONS = {
  blog: { detail: 'blog', list: 'blog_list' },
  news: { detail: 'news', list: 'news_list' },
  works: { detail: 'works', list: 'works_list' },
  gallery: { detail: 'gallery', list: 'gallery_list' },
  log: { detail: 'log', list: 'log_list' },
} as const;

type SectionName = keyof typeof SECTIONS;

const STATIC_PAGES: Record<string, ContentType> = { '/': 'home', '/about': 'about', '/contact': 'contact' };

const isSection = (name: string | undefined): name is SectionName => name !== undefined && Object.hasOwn(SECTIONS, name);

const normalize = (pathname: string): string => {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
};

const decodeSlug = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

const resolveSectionContext = (section: SectionName, rest: string[]): ContentContext => {
  const { detail, list } = SECTIONS[section];
  const [first, second] = rest;
  if (first === undefined) return { type: list, slug: '' };
  // /blog/page/2 — paginated archive, not an article.
  if (first === 'page' && second !== undefined) return { type: list, slug: '' };
  // Draft preview frames are not published content.
  if (first === 'preview') return { type: 'other', slug: '' };
  return { type: detail, slug: decodeSlug(first) };
};

export const resolveContentContext = (pathname: string): ContentContext => {
  const path = normalize(pathname);
  const staticType = STATIC_PAGES[path];
  if (staticType !== undefined) return { type: staticType, slug: '' };

  const [section, ...rest] = path.split('/').filter((part) => part !== '');
  if (!isSection(section)) return { type: 'other', slug: '' };
  return resolveSectionContext(section, rest);
};

export const NOT_FOUND_CONTEXT: ContentContext = { type: 'not_found', slug: '' };
