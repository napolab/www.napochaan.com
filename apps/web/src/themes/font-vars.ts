// Single source of truth for the CSS custom property name behind the `titleJP`
// font token (see themes/tokens/index.ts). fonts.css declares the same name as a
// literal (plain CSS cannot import it); font-vars.test.ts statically asserts the
// two match so a drift fails loudly.
export const TITLE_JP_VAR = '--font-zen-kaku-gothic-new';

// The family TITLE_JP_VAR names in fonts.css. The tight title's font swap
// (components/page-header/title-font-swap) asks document.fonts for it by name.
export const TITLE_JP_FAMILY = 'Zen Kaku Gothic New';

// Marks the non-blocking font-faces.css <link> in layouts/site-layout.astro, so the
// title's font swap can wait for the @font-face rules to register.
export const FONT_FACES_LINK_ATTRIBUTE = 'data-font-faces';
