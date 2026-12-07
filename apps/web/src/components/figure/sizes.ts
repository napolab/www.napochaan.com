import { breakpoints } from '@themes/breakpoints';
import { CONTENT_MAX_WIDTH_PX } from '@themes/layout';

import type { Props } from './index';

// Horizontal gutters of the site-shell `stage` around the content column: band (24px)
// + 8px a side below the desktop breakpoint, band + 24px a side from 768px
// (site-shell/styles.css.ts). The safe-area insets only ever narrow it.
const GUTTERS_PX = { narrow: 64, desktop: 96 } as const;

// The widest the content column ever gets: the 1180px stage minus its gutters.
const COLUMN_MAX_PX = CONTENT_MAX_WIDTH_PX - GUTTERS_PX.desktop;

// The intrinsic frame renders at `min(var(--figure-width), 85%)` of the content
// column (see styles.css.ts). Mirrors the `85%` literal there by hand (Panda
// extracts that literal statically and cannot evaluate an imported constant);
// sizes.test.ts pins the two together.
const INTRINSIC_COLUMN_RATIO = 0.85;

// The frame (and the fill-fit image) is 16:9 and the picture is `object-fit: contain`,
// so a source narrower than 16:9 renders at frameHeight * aspect — narrower than the
// frame. Wider sources fill the frame edge to edge.
const FRAME_ASPECT = 16 / 9;

const round = (value: number, digits: number): number => parseFloat(value.toFixed(digits));

// Fraction of the frame width the contained picture actually occupies.
const containedRatio = (width: number, height: number | undefined): number => {
  if (height === undefined || height <= 0 || width <= 0) return 1;
  return round(Math.min(1, width / height / FRAME_ASPECT), 3);
};

type Column = { readonly query: string | undefined; readonly maxPx: number; readonly calc: string | undefined };

// The content column at each breakpoint, widest first. `calc` is the fluid width;
// the first entry is capped at the pixel max.
const COLUMNS: readonly Column[] = [
  { query: `(min-width: ${CONTENT_MAX_WIDTH_PX}px)`, maxPx: COLUMN_MAX_PX, calc: undefined },
  { query: `(min-width: ${breakpoints.desktop})`, maxPx: 0, calc: `100vw - ${GUTTERS_PX.desktop}px` },
  { query: undefined, maxPx: 0, calc: `100vw - ${GUTTERS_PX.narrow}px` },
];

const fluidWidth = (calc: string, factor: number): string => (factor === 1 ? `calc(${calc})` : `calc((${calc}) * ${factor})`);

const entryFor = (column: Column, factor: number, cap: number | undefined): string => {
  const value = column.calc === undefined ? `${Math.round(COLUMN_MAX_PX * factor)}px` : fluidWidth(column.calc, factor);
  if (cap === undefined) return value;
  return `min(${Math.round(cap)}px, ${value})`;
};

const build = (factor: number, cap: number | undefined): string =>
  COLUMNS.map((column) => {
    const value = entryFor(column, factor, cap);
    return column.query === undefined ? value : `${column.query} ${value}`;
  }).join(', ');

// Default `sizes` when the caller doesn't pass one: the real rendered width of the
// picture. Fill fit spans the content column (viewport minus the stage gutters, capped
// at the column max); intrinsic fit is min(source width, 85% of it). Either way a
// portrait source is contained inside the 16:9 frame, which scales the width down.
export const resolveSizes = (fit: Props['fit'], width: number, sizes: Props['sizes'], height?: number): string => {
  if (sizes !== undefined) return sizes;
  const contained = containedRatio(width, height);
  if (fit === 'intrinsic') {
    return build(round(INTRINSIC_COLUMN_RATIO * contained, 4), Math.round(width * contained));
  }
  return build(contained, undefined);
};
