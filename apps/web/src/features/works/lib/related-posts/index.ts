import type { Post } from '../../../blog/post';
import type { WorkRow } from '../../work-row';

// Shorter titles ("a", "01") would match nearly any text, so they never count.
const MIN_TITLE_LENGTH = 3;

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A link to `/works/<slug>` anywhere in the serialized body (link node url, autolinks).
// The lookahead keeps `/works/foo` from matching `/works/foo-2`.
const linksToWork = (post: Post, slug: string): boolean => {
  if (post.body === undefined) return false;

  return new RegExp(`/works/${escapeRegExp(encodeURIComponent(slug))}(?![A-Za-z0-9_%-])`).test(JSON.stringify(post.body));
};

const mentionsWork = (post: Post, title: string): boolean => {
  if (title.length < MIN_TITLE_LENGTH) return false;

  return post.title.includes(title) || post.excerpt.includes(title);
};

// Blog posts that point at `work`: first the ones whose body links to its detail page,
// then the ones whose title / excerpt mention its title, newest first within each group,
// capped at `limit`. Reads the already-loaded blog list — no extra query. Pure.
export const relatedPosts = (posts: readonly Post[], work: WorkRow, limit = 3): Post[] => {
  const newestFirst = [...posts].sort((a, b) => b.date.localeCompare(a.date));
  const linked = newestFirst.filter((post) => linksToWork(post, work.slug));
  const mentioned = newestFirst.filter((post) => !linked.includes(post) && mentionsWork(post, work.title));

  return [...linked, ...mentioned].slice(0, limit);
};
