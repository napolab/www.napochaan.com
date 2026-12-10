// Pure helpers behind <title-font-swap> (./element.ts).
//
// Zen Kaku Gothic New ships as unicode-range subsets, one file each, and the browser
// swaps every file in as soon as it arrives. A long title needs several of them, so it
// passes through mixed states whose line width differs from both the fallback and the
// full font; on the measured blog title the mixed state fit one line where both ends
// take two, so the article moved by a line twice (CLS ≈ 0.057). The title therefore
// paints in the fallback-only stack until every face its text needs has loaded, then
// switches once.

// The marker the element sets on the h1; styles.css.ts switches the stack on it.
export const TITLE_FONT_ATTRIBUTE = 'data-font';
export const TITLE_FONT_READY = 'ready';

export type TitleFontStep = 'wait' | 'ready' | 'load';

/**
 * What the title should do now. `registered`: the family's @font-face rules are in
 * document.fonts. `loaded`: document.fonts.check() for the title's text. Before the
 * rules register, check() reports true ("nothing to load"), so it only counts after.
 */
export const titleFontStepOf = ({ registered, loaded }: { registered: boolean; loaded: boolean }): TitleFontStep => {
  if (!registered) return 'wait';
  if (loaded) return 'ready';

  return 'load';
};

const unquote = (family: string): string => family.replace(/^["']|["']$/g, '');

/** Whether any face of `family` is registered (a CSS-connected FontFace keeps the quotes). */
export const isFamilyRegistered = (faces: Iterable<{ family: string }>, family: string): boolean => {
  for (const face of faces) {
    if (unquote(face.family) === family) return true;
  }

  return false;
};

/** The CSS font shorthand for the family at the title's computed weight and size. */
export const titleFontOf = ({ fontWeight, fontSize }: { fontWeight: string; fontSize: string }, family: string): string => `${fontWeight} ${fontSize} "${family}"`;
