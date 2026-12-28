// Page metadata shape produced by the resolve-*-metadata helpers and rendered
// into <head> by the page layout. Mirrors the subset of Next's `Metadata` the
// site uses, so the helpers port unchanged.

import type { ExtractedVideo } from '@utils/lexical/extract-videos';

import type { StructuredDataInput } from '../json-ld';

type AlternateLink = { url: string; title: string };

// `type` / `width` / `height` render as og:image:* (and twitter:image:* when the
// twitter card inherits the og images), as Next emitted them for file-convention images.
type OpenGraphImage = { url: string; type?: string; width?: number; height?: number };

export type Metadata = {
  // A bare title gets the site suffix appended; `absolute` is used verbatim.
  title: string | { absolute: string };
  description?: string;
  alternates?: {
    canonical?: string;
    types?: Record<string, AlternateLink[]>;
  };
  openGraph?: {
    type: 'website' | 'article';
    siteName: string;
    locale: string;
    url: string;
    title: string;
    description?: string;
    images?: OpenGraphImage[];
    // article:published_time / article:modified_time (ISO), only for type 'article'.
    publishedTime?: string;
    modifiedTime?: string;
  };
  twitter?: {
    card: 'summary' | 'summary_large_image';
    title: string;
    description?: string;
    images?: string[];
  };
  // schema.org JSON-LD descriptor, resolved by buildMetadata against the page's
  // canonical / description / OG image (see ../json-ld).
  structuredData?: StructuredDataInput;
  // Uploaded videos of the page body; each becomes a VideoObject JSON-LD. Missing
  // name / description / uploadDate fall back to the page's (see buildMetadata).
  videos?: readonly ExtractedVideo[];
  // BreadcrumbList steps (home → section → page), root-relative paths; resolved to
  // absolute URLs by buildMetadata.
  breadcrumb?: { name: string; path: string }[];
};
