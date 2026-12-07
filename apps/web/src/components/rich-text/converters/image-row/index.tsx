import { Figure } from '@components/figure';
import { formatBlurURL } from '@components/image/helper';

import * as styles from './styles.css';

import type { JSXConverters } from '@payloadcms/richtext-lexical/react';

import type { NodeTypes } from '../types';

// A populated media value carries url/width/height/alt; an unpopulated one is a
// numeric id (or absent). Narrow via a type guard so the Payload type is never
// widened or edited — mirrors the upload converter's value guards.
type PopulatedImage = {
  readonly url: string;
  readonly alt: string;
  readonly width: number;
  readonly height: number;
};

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const populatedImageOf = (image: unknown): PopulatedImage | undefined => {
  if (!isObject(image)) return undefined;
  const { url } = image;
  if (typeof url !== 'string') return undefined;
  const alt = typeof image.alt === 'string' ? image.alt : '';
  const width = typeof image.width === 'number' ? image.width : 800;
  const height = typeof image.height === 'number' ? image.height : 450;
  return { url, alt, width, height };
};

const captionOf = (caption: unknown, fallbackAlt: string): string | undefined => {
  if (typeof caption === 'string' && caption !== '') return caption;
  return fallbackAlt === '' ? undefined : fallbackAlt;
};

// One row cell: a cover Figure (16:9 + blurred backdrop). The caption prefers the
// cell's explicit `caption`, falling back to the media `alt` so a cover image is
// never label-less (same policy as the single-upload converter). `zoomable` makes
// the cell a tap target that opens the shared gallery Lightbox, matching the
// standalone in-body image.
// The row is 85% of the content column (viewport minus the stage gutters, 64px below
// 768px / 96px from it, capped at 1084px), so each cell above that breakpoint is half
// of that: 1084 * 0.85 / 2 ≈ 460px. Below it the cells share the row once the row's OWN
// container (not the viewport) clears the 480px container query in styles.css.ts —
// 0.85 * (vw - 64) >= 480 at roughly 629px viewport. Narrower than that a cell is the
// whole row.
export const IMAGE_ROW_CELL_SIZES = '(min-width: 1180px) 460px, (min-width: 768px) calc((100vw - 96px) * 0.425), (min-width: 629px) calc((100vw - 64px) * 0.425), calc((100vw - 64px) * 0.85)';

export type ImageRowFigure = PopulatedImage & { readonly caption: string | undefined };

/** The populated cells of an `image-row` block, in order (unpopulated ones skipped). Pure. */
export const imageRowFiguresOf = (cells: unknown): readonly ImageRowFigure[] => {
  if (!Array.isArray(cells)) return [];

  return cells.reduce<ImageRowFigure[]>((acc, cell: unknown) => {
    if (!isObject(cell)) return acc;
    const image = populatedImageOf(cell.image);
    if (image === undefined) return acc;
    return [...acc, { ...image, caption: captionOf(cell.caption, image.alt) }];
  }, []);
};

const cellFigure = (figure: ImageRowFigure, key: number): React.ReactNode => (
  <div key={key} className={styles.cellRoot}>
    <Figure
      src={figure.url}
      alt={figure.alt}
      width={figure.width}
      height={figure.height}
      caption={figure.caption}
      variant="cover"
      zoomable
      sizes={IMAGE_ROW_CELL_SIZES}
      placeholder="blur"
      blurDataURL={formatBlurURL(figure.url, { blur: 20 })}
    />
  </div>
);

/**
 * Renders the `image-row` lexical block: exactly two cover images side by side
 * (`apps/cms/src/blocks/image-row` enforces minRows/maxRows = 2). Cells whose image is not
 * a populated media object (numeric id / missing) are skipped. On a narrow
 * container the row scrolls horizontally; once wide enough the two cells share the
 * row evenly (see styles).
 */
export const imageRowBlockConverters: NonNullable<JSXConverters<NodeTypes>['blocks']> = {
  'image-row': ({ node }) => {
    const figures = imageRowFiguresOf(node.fields.cells);
    if (figures.length === 0) return null;

    return <div className={styles.root}>{figures.map(cellFigure)}</div>;
  },
};
