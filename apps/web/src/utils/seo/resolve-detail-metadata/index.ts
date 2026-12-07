import { extractPlainText } from '@utils/lexical/extract-plain-text';

import type { Metadata } from '../metadata';
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

// The admin-entered SEO group, already coerced to the consumed shape (NULLs →
// undefined, populated media → its url string) at the data-layer boundary.
type DetailSeo = {
  title?: string;
  description?: string;
  image?: string;
};

export type ResolveDetailMetadataArgs = {
  docTitle: string;
  // Canonical path, emitted as the relative og:url (resolved via metadataBase).
  path: string;
  seo?: DetailSeo;
  body?: SerializedEditorState;
  // Entity-specific description sources tried in order before the body excerpt
  // (e.g. blog `excerpt`, works `description`). Empty strings are ignored.
  descriptionCandidates?: readonly (string | undefined)[];
  // Accepted but ignored: the file-convention `opengraph-image.tsx` route now
  // owns og:image / twitter:image for detail pages, so this helper no longer
  // emits explicit images. Kept so the three call sites compile unchanged.
  imageCandidates?: readonly (string | undefined)[];
  // Per-page generic JP fallback when no description source yields text.
  genericDescription: string;
  // Accepted but ignored — see `imageCandidates`.
  defaultImage: string;
  // The section the page belongs to (e.g. blog), for the BreadcrumbList.
  section?: { name: string; path: string };
  // ISO dates for article:published_time / article:modified_time (when known).
  publishedTime?: string;
  modifiedTime?: string;
  // Optional path of the page's `.md` twin, surfaced as a text/markdown alternate.
  markdown?: string;
};

const SUFFIX = ' — napochaan';
const SITE_NAME = 'napochaan';
const MAX_DESCRIPTION = 120;

// The first non-empty string in a candidate list, or undefined when none qualify.
const firstNonEmpty = (candidates: readonly (string | undefined)[]): string | undefined => {
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== '') return candidate;
  }

  return undefined;
};

// Collapses runs of whitespace to a single space and trims the ends.
const collapseWhitespace = (value: string): string => value.replace(/\s+/g, ' ').trim();

// Splits one line into sentences, keeping each terminator (。！？ ! ? and a `.`
// followed by whitespace/end, so `v1.2` is not cut).
const SENTENCE_PATTERN = /.+?(?:[。！？!?]+|\.(?=\s|$)|$)/gu;

const splitSentences = (text: string): string[] =>
  text
    .split(/\n+/)
    .flatMap((line) => line.match(SENTENCE_PATTERN) ?? [])
    .map(collapseWhitespace)
    .filter((sentence) => sentence !== '');

// Cuts a single over-long sentence on the latest soft break (、， or space) within
// MAX_DESCRIPTION, falling back to a hard cut, and appends an ellipsis.
const cutLongSentence = (sentence: string): string => {
  const slice = sentence.slice(0, MAX_DESCRIPTION);
  const softBreak = Math.max(slice.lastIndexOf('、'), slice.lastIndexOf('，'), slice.lastIndexOf(' '));
  const head = softBreak > 0 ? slice.slice(0, softBreak + 1) : slice;

  return `${head.trimEnd().replace(/[、，,]$/u, '')}…`;
};

// Packs whole sentences up to MAX_DESCRIPTION so the description ends on a sentence
// boundary. Only when the first sentence alone is too long does it fall back to a
// soft cut with an ellipsis.
const truncate = (text: string): string => {
  const sentences = splitSentences(text);
  const [first] = sentences;
  if (first === undefined) return '';
  if (first.length > MAX_DESCRIPTION) return cutLongSentence(first);

  const packed = sentences.reduce<{ value: string; done: boolean }>(
    (acc, sentence) => {
      if (acc.done) return acc;
      const next = acc.value === '' ? sentence : `${acc.value} ${sentence}`;
      if (next.length > MAX_DESCRIPTION) return { ...acc, done: true };

      return { value: next, done: false };
    },
    { value: '', done: false },
  );

  return packed.value;
};

// The body excerpt: plain text from the rich-text body, cut on a sentence boundary.
// Returns undefined when the body is absent or yields no text.
const bodyExcerpt = (body?: SerializedEditorState): string | undefined => {
  const text = truncate(extractPlainText(body, '\n'));
  if (text === '') return undefined;

  return text;
};

// First non-empty: meta → field candidates → body excerpt → generic fallback.
const pickDescription = (args: ResolveDetailMetadataArgs): string => {
  const fromCandidates = firstNonEmpty([args.seo?.description, ...(args.descriptionCandidates ?? [])]);
  if (fromCandidates !== undefined) return fromCandidates;

  return bodyExcerpt(args.body) ?? args.genericDescription;
};

const resolveDescription = (args: ResolveDetailMetadataArgs): string => collapseWhitespace(pickDescription(args));

// Builds a Next `Metadata` object from the admin `meta` group with content-derived
// fallbacks. When `meta.title` is set it is the complete title (bypasses the root
// `%s — napochaan` template via `absolute`); otherwise the bare docTitle is
// returned so the template appends the suffix. og:image / twitter:image are
// intentionally NOT emitted — the file-convention `opengraph-image.tsx` route
// owns them for detail pages (emitting them here would override that). Pure.
export const resolveDetailMetadata = (args: ResolveDetailMetadataArgs): Metadata => {
  const description = resolveDescription(args);
  const metaTitle = args.seo?.title;
  const hasMetaTitle = metaTitle !== undefined && metaTitle !== '';
  const displayTitle = hasMetaTitle ? metaTitle : `${args.docTitle}${SUFFIX}`;

  return {
    title: hasMetaTitle ? { absolute: metaTitle } : args.docTitle,
    description,
    alternates: args.markdown === undefined ? { canonical: args.path } : { canonical: args.path, types: { 'text/markdown': [{ url: args.markdown, title: args.docTitle }] } },
    openGraph: {
      type: 'article',
      siteName: SITE_NAME,
      locale: 'ja_JP',
      url: args.path,
      title: displayTitle,
      description,
      ...(args.publishedTime === undefined ? {} : { publishedTime: args.publishedTime }),
      ...(args.modifiedTime === undefined ? {} : { modifiedTime: args.modifiedTime }),
    },
    ...(args.section === undefined ? {} : { breadcrumb: [{ name: 'home', path: '/' }, args.section, { name: args.docTitle, path: args.path }] }),
    twitter: { card: 'summary_large_image', title: displayTitle, description },
  };
};
