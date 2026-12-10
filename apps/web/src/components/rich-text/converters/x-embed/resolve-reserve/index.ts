import { markRenderShortLived } from '@lib/render-freshness';
import { estimateXEmbedReserve } from '@utils/x-embed/reserve';
import { fetchXPostSyndication, isTransientXSyndicationFailure } from '@utils/x-embed/syndication';

import type { XEmbedReserve } from '@utils/x-embed/reserve';
import type { XSyndicationDeps, XSyndicationFailure, XSyndicationPost } from '@utils/x-embed/syndication';

export type ResolveXEmbedReserveDeps = {
  syndication?: XSyndicationDeps;
  estimate?: (post: XSyndicationPost) => XEmbedReserve | undefined;
  // Called when the lookup failed transiently (timeout / 429 / 5xx): the page renders
  // without the reserve and must not be kept at the edge for the long `cms` TTL.
  markShortLived?: () => void;
};

const onFailure = (statusID: string, failure: XSyndicationFailure, markShortLived: () => void): undefined => {
  console.warn(`[x-embed] no syndication data for status ${statusID}; reserving the default height`, failure);
  if (isTransientXSyndicationFailure(failure)) markShortLived();
  return undefined;
};

/**
 * A post's reserved embed height for SSR (../x-embed.astro), or undefined to keep the
 * default 16rem: the syndication lookup failed (logged once, so a deleted post or an
 * unreachable endpoint leaves a trace; a transient failure also shortens the page's edge
 * TTL), or the post has a shape the estimator is not calibrated for (expected, silent).
 * Never throws: the reserve is an optimization, and rich-text.astro awaits every lookup
 * together, so one throw would fail the whole page.
 */
export const resolveXEmbedReserve = async (statusID: string, deps: ResolveXEmbedReserveDeps = {}): Promise<XEmbedReserve | undefined> => {
  const { estimate = estimateXEmbedReserve, markShortLived = markRenderShortLived } = deps;
  try {
    const result = await fetchXPostSyndication(statusID, deps.syndication);

    return result.match(estimate, (failure) => onFailure(statusID, failure, markShortLived));
  } catch (error) {
    console.warn(`[x-embed] reserve lookup threw for status ${statusID}; reserving the default height`, error);
    return undefined;
  }
};
