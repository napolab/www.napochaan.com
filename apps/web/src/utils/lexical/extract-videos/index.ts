import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

// An uploaded video found in a rich-text body. Every field but `url` is optional: the
// caller (buildMetadata) falls back to the page title / description / publish date.
export type ExtractedVideo = {
  url: string;
  name?: string;
  description?: string;
  uploadDate?: string;
};

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord => typeof value === 'object' && value !== null;

const nonEmptyString = (value: unknown): string | undefined => (typeof value === 'string' && value !== '' ? value : undefined);

const childrenOf = (node: UnknownRecord): readonly unknown[] => (Array.isArray(node.children) ? node.children : []);

// The first ISO-like timestamp among the media doc's createdAt / updatedAt.
const uploadDateOf = (doc: UnknownRecord): string | undefined => {
  const created = nonEmptyString(doc.createdAt);
  if (created !== undefined && !Number.isNaN(Date.parse(created))) return created;
  const updated = nonEmptyString(doc.updatedAt);
  if (updated !== undefined && !Number.isNaN(Date.parse(updated))) return updated;

  return undefined;
};

const optional = <K extends string>(key: K, value: string | undefined): { [P in K]?: string } => (value === undefined ? {} : ({ [key]: value } as { [P in K]?: string }));

// Same condition as the renderer's `uploadVideoOf` (components/rich-text/converters/upload):
// an upload node whose populated doc has a string url and a `video/*` mimeType.
const videoOf = (node: UnknownRecord): ExtractedVideo | undefined => {
  if (node.type !== 'upload') return undefined;
  const doc = node.value;
  if (!isRecord(doc)) return undefined;
  if (typeof doc.url !== 'string' || typeof doc.mimeType !== 'string' || !doc.mimeType.startsWith('video/')) return undefined;

  const caption = isRecord(node.fields) ? nonEmptyString(node.fields.caption) : undefined;
  const text = caption ?? nonEmptyString(doc.alt);

  return { url: doc.url, ...optional('name', text), ...optional('description', text), ...optional('uploadDate', uploadDateOf(doc)) };
};

// Pre-order walk so videos come out in document order.
const collect = (node: unknown): ExtractedVideo[] => {
  if (!isRecord(node)) return [];
  const own = videoOf(node);

  return [...(own === undefined ? [] : [own]), ...childrenOf(node).flatMap(collect)];
};

/** Uploaded videos in a rich-text body, in document order, first occurrence per url. Pure. */
export const extractVideos = (body?: SerializedEditorState): ExtractedVideo[] => {
  if (body === undefined) return [];
  const seen = new Set<string>();

  return collect(body.root).filter((video) => {
    if (seen.has(video.url)) return false;
    seen.add(video.url);

    return true;
  });
};
