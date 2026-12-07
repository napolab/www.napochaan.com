import { breakpoints } from '@themes/breakpoints';
import { CONTENT_MAX_WIDTH_PX } from '@themes/layout';

import type { GalleryArea } from './index';

// Column span of each named template area out of the 6-column grid in styles.css.ts.
const COLUMN_SPAN: Record<GalleryArea, number> = {
  lead: 2,
  sub: 2,
  wide: 4,
  square: 2,
  column: 2,
  inset: 2,
};

const COLUMNS = 6;

// Horizontal gutters of the site-shell `stage` around the content column: band (24px)
// + 8px a side below the desktop breakpoint, band + 24px a side from 768px
// (site-shell/styles.css.ts). The safe-area insets only ever narrow it.
const GUTTERS_PX = { narrow: 64, desktop: 96 } as const;

// The widest the content column ever gets: the 1180px stage minus its gutters.
const COLUMN_MAX_PX = CONTENT_MAX_WIDTH_PX - GUTTERS_PX.desktop;

/** `sizes` attribute for a gallery cell: the grid fills the content column, so a cell
 * spanning n of 6 columns is n/6 of it — the viewport minus the stage gutters, capped
 * at the column max. The 2px seams and border are ignored (a few px over-estimate). */
export const gallerySizes = (area: GalleryArea): string => {
  const span = COLUMN_SPAN[area];
  const maxPx = Math.round((COLUMN_MAX_PX * span) / COLUMNS);

  return [
    `(min-width: ${CONTENT_MAX_WIDTH_PX}px) ${maxPx}px`,
    `(min-width: ${breakpoints.desktop}) calc((100vw - ${GUTTERS_PX.desktop}px) * ${span} / ${COLUMNS})`,
    `calc((100vw - ${GUTTERS_PX.narrow}px) * ${span} / ${COLUMNS})`,
  ].join(', ');
};
