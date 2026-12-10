import { Link } from '@components/link';
import { parseXPostURL } from '@utils/x-embed/parse-url';

import * as styles from './styles.css';

import type { XPostRef } from '@utils/x-embed/parse-url';
import type { JSXConverters } from '@payloadcms/richtext-lexical/react';

import type { NodeTypes } from '../types';

export type XEmbedProps = {
  url: string;
  caption: string | undefined;
  post: XPostRef;
};

/**
 * The renderable shape of an `x-embed` block's fields, or undefined when the URL is
 * missing or not an X post URL (the block renders nothing then, like youtube-embed).
 * Shared by the React converter and the `.astro` segmenter so both parse once, alike.
 */
export const xEmbedOf = (fields: { url?: unknown; caption?: unknown }): XEmbedProps | undefined => {
  const { url, caption } = fields;
  if (typeof url !== 'string') return undefined;
  const post = parseXPostURL(url);
  if (post === undefined) return undefined;

  return { url, caption: typeof caption === 'string' && caption !== '' ? caption : undefined, post };
};

const fallbackLabel = (screenName: string | undefined): string => (screenName === undefined ? 'X のポストを見る' : `@${screenName} のポストを X で見る`);

// The post's path, shown under the label so a reader sees where the card leads even
// when the post itself never renders (deleted / protected / script blocked).
const postPath = ({ statusID, screenName }: XPostRef): string => `x.com/${screenName ?? 'i'}/status/${statusID}`;

/**
 * An X (Twitter) post embed. Server markup only: a `<figure>` whose target box holds
 * a fallback link card to the post — what no-JS visitors, blocked scripts and deleted
 * posts see. On the page, the `<x-embed>` element (./x-embed.astro + ./element.ts)
 * lazily loads X's widgets.js and mounts the post into the target, then sets
 * `data-state="ready"` on the figure, which hides the card.
 */
export const XEmbed = ({ url, caption, post }: XEmbedProps) => (
  <figure className={styles.root}>
    {/* data-x-embed-target / -fallback: ./markers (read by ./element.ts and ./styles.css). */}
    <div className={styles.target} data-x-embed-target="">
      <Link className={styles.fallback} href={url} target="_blank" rel="noopener noreferrer" tone="inherit" underline={false} data-x-embed-fallback="">
        <span className={styles.label}>{fallbackLabel(post.screenName)}</span>
        <span className={styles.path}>{postPath(post)}</span>
      </Link>
    </div>
    {caption !== undefined ? <figcaption className={styles.caption}>{caption}</figcaption> : null}
  </figure>
);

/**
 * Renders the `x-embed` lexical block (`apps/cms/src/blocks/x-embed`, blockType
 * 'x-embed') for the React RichText. The `.astro` RichText renders the same XEmbed
 * inside the `<x-embed>` element (see ../../segment) so only pages with a post load
 * widgets.js.
 */
export const xEmbedBlockConverters: NonNullable<JSXConverters<NodeTypes>['blocks']> = {
  'x-embed': ({ node }) => {
    const embed = xEmbedOf(node.fields);
    if (embed === undefined) return null;

    return <XEmbed {...embed} />;
  },
};
