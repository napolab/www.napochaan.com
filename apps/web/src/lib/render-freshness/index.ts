import { findRequestContext } from '../request-context';

// Per-request "this render is built on a transient upstream failure" flag, for data that
// is optional to the page (it still renders a 200) but whose absence should not be
// pinned for a year by the `cms` policy (`s-maxage=31536000`, emptied only by a publish
// purge or deploy). The worker's Astro handler (worker/handlers/astro) creates one per
// request and threads it to page code through the request context; when set, the
// cache-control middleware downgrades the `cms` policy to the short `timeSensitive` one
// (`s-maxage=3600`), so the page heals within the hour. A failed CMS read is a different
// matter (cms-health: no-store).
// First user: an X post embed whose syndication lookup hit a timeout / 429 / 5xx renders
// without its reserved height (converters/x-embed/resolve-reserve).

export type RenderFreshness = { readonly isShortLived: () => boolean; readonly markShortLived: () => void };

// Hono context variable set by the Astro handler and read by the cache-control middleware.
export type RenderFreshnessVariables = { renderShortLived?: boolean };

export const createRenderFreshness = (): RenderFreshness => {
  const state = { shortLived: false };

  return {
    isShortLived: () => state.shortLived,
    markShortLived: () => {
      state.shortLived = true;
    },
  };
};

/** Marks the current request's render short-lived; a no-op outside a worker request (tests, the Astro container). */
export const markRenderShortLived = (): void => {
  findRequestContext()?.freshness?.markShortLived();
};
