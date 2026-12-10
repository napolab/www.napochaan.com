import type { XEmbedReserve } from '@utils/x-embed/reserve';

// The `<x-embed>` wrapper's inline custom properties carrying a post's reserved height
// (@utils/x-embed/reserve). ../styles.css.ts reads them on the target box under the
// `data-reserve` marker; the names are literal there too (Panda extracts statically),
// so ../reserve-css-sync.test.ts reads that source to keep both in step.
export const X_EMBED_RESERVE_ATTRIBUTE = 'data-reserve';

export const X_EMBED_RESERVE_PROPERTIES = {
  phone: '--x-embed-fixed-phone',
  narrow: '--x-embed-fixed-narrow',
  mid: '--x-embed-fixed-mid',
  wide: '--x-embed-fixed-wide',
  mediaRatio: '--x-embed-media-ratio',
} as const;

export const xEmbedReserveStyleOf = ({ fixed, mediaRatio }: XEmbedReserve): string =>
  [
    `${X_EMBED_RESERVE_PROPERTIES.phone}: ${fixed.phone}px`,
    `${X_EMBED_RESERVE_PROPERTIES.narrow}: ${fixed.narrow}px`,
    `${X_EMBED_RESERVE_PROPERTIES.mid}: ${fixed.mid}px`,
    `${X_EMBED_RESERVE_PROPERTIES.wide}: ${fixed.wide}px`,
    `${X_EMBED_RESERVE_PROPERTIES.mediaRatio}: ${mediaRatio}`,
  ].join('; ');
