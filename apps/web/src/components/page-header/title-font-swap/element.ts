import { FONT_FACES_LINK_ATTRIBUTE, TITLE_JP_FAMILY } from '@themes/font-vars';

import { TITLE_FONT_ATTRIBUTE, TITLE_FONT_READY, isFamilyRegistered, titleFontOf, titleFontStepOf } from './index';

// `<title-font-swap>` — switches the tight PageHeader title (../page-header.astro) from
// its fallback-only stack to Zen Kaku Gothic New in ONE step (why: ./index.ts).
// Client-only: imported solely from the component's bundled `<script>`.
//
// Shape: a `display: contents` wrapper around the h1. On connect it asks document.fonts
// whether every face the title's text needs is loaded:
//   - yes (warm cache): marks the h1 ready at once, so it never paints mixed.
//   - no: document.fonts.load() for that text — the fallback-only h1 never requests
//     the faces itself — and marks it ready once they have all arrived.
//   - the @font-face rules are not registered yet (font-faces.css still loading as a
//     print-media sheet): waits for that <link>, then asks once more.
// Any failure (load rejected / no face matched / rules never register) leaves the
// fallback, which is metric-matched vertically (global.css).
//
// connectedCallback (not a run-once script) so a title reached by a <ClientRouter />
// soft navigation swaps too; there the sheet is already in place.
export const TITLE_FONT_SWAP_TAG = 'title-font-swap';

const markReady = (h1: HTMLElement) => {
  h1.setAttribute(TITLE_FONT_ATTRIBUTE, TITLE_FONT_READY);
};

// The sheet is still pending while its media is the layout's `print` placeholder.
const pendingFontFacesLink = (): HTMLLinkElement | undefined => {
  const link = document.querySelector(`link[${FONT_FACES_LINK_ATTRIBUTE}]`);
  if (!(link instanceof HTMLLinkElement) || link.media !== 'print') return undefined;

  return link;
};

const loadFaces = async (h1: HTMLElement, font: string, text: string) => {
  try {
    const faces = await document.fonts.load(font, text);
    if (faces.length > 0) markReady(h1);
  } catch {
    // Stay on the fallback: the title is fully readable in it.
  }
};

export class TitleFontSwapElement extends HTMLElement {
  #abort: AbortController | undefined;

  connectedCallback() {
    const h1 = this.querySelector('h1');
    if (h1 === null || h1.hasAttribute(TITLE_FONT_ATTRIBUTE)) return;
    this.#run(h1, true);
  }

  disconnectedCallback() {
    this.#abort?.abort();
    this.#abort = undefined;
  }

  #run(h1: HTMLElement, mayWait: boolean) {
    const text = h1.textContent ?? '';
    const font = titleFontOf(getComputedStyle(h1), TITLE_JP_FAMILY);
    const step = titleFontStepOf({ registered: isFamilyRegistered(document.fonts, TITLE_JP_FAMILY), loaded: document.fonts.check(font, text) });
    switch (step) {
      case 'ready':
        markReady(h1);
        return;
      case 'load':
        void loadFaces(h1, font, text);
        return;
      case 'wait':
        if (mayWait) this.#waitForFontFaces(h1);
        return;
    }
  }

  #waitForFontFaces(h1: HTMLElement) {
    const link = pendingFontFacesLink();
    if (link === undefined) return;
    this.#abort?.abort();
    this.#abort = new AbortController();
    // Registered after the layout's inline onload, so the media is `all` by then.
    link.addEventListener('load', () => this.#run(h1, false), { once: true, signal: this.#abort.signal });
  }
}

// Idempotent: the bundled script may evaluate again (HMR, a second bundle).
export const defineTitleFontSwapElement = () => {
  if (customElements.get(TITLE_FONT_SWAP_TAG) !== undefined) return;
  customElements.define(TITLE_FONT_SWAP_TAG, TitleFontSwapElement);
};
