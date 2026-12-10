import { XWidgetsLoadError, loadXWidgets } from './load-widgets';
import { X_EMBED_TARGET_ATTRIBUTE } from './markers';

import type { XTweetOptions } from './load-widgets';
import type { XEmbedState } from './markers';

// `<x-embed status-id="…">` — the framework-free driver of ./x-embed.astro (no React
// island). Client-only: imported solely from the component's bundled `<script>`, so
// widgets.js is only ever requested on pages that render an X post.
//
// Shape: a `display: contents` wrapper around the static XEmbed markup (./index.tsx):
// a <figure> whose `[data-x-embed-target]` box holds the fallback link card. The
// element has no box of its own, so it observes the figure. Once the figure comes
// within ROOT_MARGIN of the viewport it loads widgets.js (./load-widgets, one script
// per document) and asks it to mount the post into the target, then sets the figure's
// `data-state`: `ready` hides the fallback, `error` (script blocked / failed, or a
// deleted / protected post) leaves the fallback link as the embed.
//
// Per-element connectedCallback (not widgets.js's own page scan) so posts on a page
// reached by a <ClientRouter /> soft navigation mount too.
export const X_EMBED_TAG = 'x-embed';

// Start loading a little before the post scrolls in, so it is usually ready on arrival.
const ROOT_MARGIN = '600px 0px';

// dnt: opt out of X's personalization tracking. conversation 'none': the post alone,
// not its parent thread. Japanese chrome, centered, light theme (the site is light).
const TWEET_OPTIONS = { dnt: true, conversation: 'none', lang: 'ja', align: 'center', theme: 'light' } as const satisfies XTweetOptions;

const setState = (figure: Element, state: XEmbedState) => {
  figure.setAttribute('data-state', state);
};

// The fallback hides failures from the visitor, so leave a trace for whoever debugs the
// page. widgets.js not loading (an extension blocking it, offline, a hung twttr.ready) is
// the visitor's environment — warn. Anything else is a bug on our side — error.
const reportFailure = (statusID: string, error: unknown) => {
  if (error instanceof XWidgetsLoadError) {
    console.warn(`[x-embed] widgets.js is unavailable; showing the fallback link for status ${statusID}`, error);
    return;
  }
  console.error(`[x-embed] failed to embed status ${statusID}; showing the fallback link`, error);
};

export class XEmbedElement extends HTMLElement {
  #observer: IntersectionObserver | undefined;

  #started = false;

  connectedCallback() {
    if (this.#started) return;
    const figure = this.querySelector('figure');
    if (figure === null) return;
    if (typeof IntersectionObserver === 'undefined') {
      this.#render(figure);
      return;
    }
    this.#stopObserving();
    this.#observer = new IntersectionObserver((entries) => this.#onIntersect(figure, entries), { rootMargin: ROOT_MARGIN });
    this.#observer.observe(figure);
  }

  disconnectedCallback() {
    this.#stopObserving();
  }

  #onIntersect(figure: HTMLElement, entries: readonly IntersectionObserverEntry[]) {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    this.#stopObserving();
    this.#render(figure);
  }

  #stopObserving() {
    this.#observer?.disconnect();
    this.#observer = undefined;
  }

  // The fallback stays in place on every failure path: data-state="error" only records
  // the outcome (it is what a no-JS visitor sees anyway), so nothing is rethrown. A thrown
  // failure is logged (reportFailure); a post X cannot show (deleted / protected:
  // createTweet resolves undefined) is an expected outcome and stays silent.
  async #render(figure: HTMLElement) {
    if (this.#started) return;
    this.#started = true;
    const statusID = this.getAttribute('status-id') ?? '';
    const target = figure.querySelector(`[${X_EMBED_TARGET_ATTRIBUTE}]`);
    if (statusID === '' || !(target instanceof HTMLElement)) {
      setState(figure, 'error');
      return;
    }
    try {
      const widgets = await loadXWidgets();
      const post = await widgets.createTweet(statusID, target, TWEET_OPTIONS);
      setState(figure, post === undefined ? 'error' : 'ready');
    } catch (error) {
      reportFailure(statusID, error);
      setState(figure, 'error');
    }
  }
}

// Idempotent: the bundled script may evaluate again (HMR, a second bundle).
export const defineXEmbedElement = () => {
  if (customElements.get(X_EMBED_TAG) !== undefined) return;
  customElements.define(X_EMBED_TAG, XEmbedElement);
};
