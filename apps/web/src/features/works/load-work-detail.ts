import { findBlogList } from '@lib/cms/blog';
import { findWorkBySlug, findWorksList } from '@lib/cms/works';

import { adjacentWorks } from './lib/adjacent-works';
import { relatedPosts } from './lib/related-posts';
import { relatedWorks } from './lib/related-works';

import type { Post } from '../blog/post';
import type { Adjacent } from './lib/adjacent-works';
import type { WorkRow } from './work-row';

export type WorkDetail = {
  work: WorkRow;
  adjacent: Adjacent;
  related: readonly WorkRow[];
  relatedPosts: readonly Post[];
};

// The detail page's data: the work (undefined → the route's 404), its neighbours in
// the archive order and up to three same-type siblings (topped up with recent works) and up to three blog posts that point at the work. A publish purges every page at
// once, so neither goes stale.
export const loadWorkDetail = async (slug: string): Promise<WorkDetail | undefined> => {
  const work = await findWorkBySlug(slug);
  if (work === undefined) return undefined;

  // The blog list is already fetched for the feed / sitemap and cached at the edge.
  const [works, posts] = await Promise.all([findWorksList(), findBlogList()]);

  return { work, adjacent: adjacentWorks(works, slug), related: relatedWorks(works, work), relatedPosts: relatedPosts(posts, work) };
};
