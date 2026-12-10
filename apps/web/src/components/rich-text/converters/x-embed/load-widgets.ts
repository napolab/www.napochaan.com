// X's official embed script (widgets.js), loaded on demand — never from a layout — by
// the first `<x-embed>` that scrolls near the viewport (./element.ts). Framework-free.
//
// One script per document: concurrent and later callers share the in-flight load. A
// failed load (blocked by an extension / network error, a script that defines no
// `twttr.widgets`, or a `twttr.ready` that never fires within READY_TIMEOUT_MS) removes
// its script and clears the cache, so a later embed (e.g. on the next page after a
// ClientRouter soft navigation) can try again.

export const X_WIDGETS_SRC = 'https://platform.twitter.com/widgets.js';

// How long to wait for `twttr.ready` after the script ran. Without a bound a ready that
// never fires would leave the shared in-flight promise pending forever and jam every
// later embed on the document.
export const READY_TIMEOUT_MS = 10_000;

// The subset of `twttr.widgets.createTweet` options this site passes.
// https://developer.x.com/en/docs/x-for-websites/embedded-tweets/guides/embedded-tweet-javascript-factory-function
export type XTweetOptions = {
  readonly dnt?: boolean;
  readonly conversation?: 'none' | 'all';
  readonly lang?: string;
  readonly align?: 'left' | 'center' | 'right';
  readonly theme?: 'light' | 'dark';
};

// `createTweet` resolves with the rendered element, or undefined when the post cannot
// be shown (deleted, protected, unknown id).
export type XWidgets = {
  readonly createTweet: (statusID: string, target: HTMLElement, options?: XTweetOptions) => Promise<HTMLElement | undefined>;
};

export class XWidgetsLoadError extends Error {
  override name = 'XWidgetsLoadError';
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isXWidgets = (value: unknown): value is XWidgets => isObject(value) && typeof value.createTweet === 'function';

type Readyable = { ready: (callback: () => void) => void };

const isReadyable = (value: unknown): value is Readyable => isObject(value) && typeof value.ready === 'function';

// `window.twttr` is untyped third-party state: read it as unknown and narrow.
const globalTwttr = (): unknown => Reflect.get(window, 'twttr');

const currentWidgets = (): XWidgets | undefined => {
  const twttr = globalTwttr();
  if (!isObject(twttr)) return undefined;
  return isXWidgets(twttr.widgets) ? twttr.widgets : undefined;
};

// After the script ran: wait for `twttr.ready` when widgets.js exposes it (at most
// `readyTimeoutMs`), then read `twttr.widgets`.
const widgetsWhenReady = (src: string, readyTimeoutMs: number): Promise<XWidgets> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new XWidgetsLoadError(`${src}: twttr.ready did not fire within ${readyTimeoutMs}ms`)), readyTimeoutMs);
    const settle = () => {
      clearTimeout(timer);
      const widgets = currentWidgets();
      if (widgets === undefined) {
        reject(new XWidgetsLoadError(`${src} did not define twttr.widgets`));
        return;
      }
      resolve(widgets);
    };
    const twttr = globalTwttr();
    if (isReadyable(twttr)) {
      twttr.ready(settle);
      return;
    }
    settle();
  });

const injectScript = (src: string): Promise<HTMLScriptElement> =>
  new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.async = true;
    script.src = src;
    script.setAttribute('charset', 'utf-8');
    script.addEventListener('load', () => resolve(script), { once: true });
    script.addEventListener(
      'error',
      () => {
        script.remove();
        reject(new XWidgetsLoadError(`failed to load ${src}`));
      },
      { once: true },
    );
    document.head.appendChild(script);
  });

const loadScriptWidgets = async (src: string, readyTimeoutMs: number): Promise<XWidgets> => {
  const script = await injectScript(src);
  try {
    return await widgetsWhenReady(src, readyTimeoutMs);
  } catch (error) {
    script.remove();
    throw error;
  }
};

export type XWidgetsLoaderOptions = { readonly readyTimeoutMs?: number };

/** A memoized widgets.js loader for `src` (tests pass a local script and may shorten the ready timeout). */
export const createXWidgetsLoader = (src: string, { readyTimeoutMs = READY_TIMEOUT_MS }: XWidgetsLoaderOptions = {}): (() => Promise<XWidgets>) => {
  const cache: { promise: Promise<XWidgets> | undefined } = { promise: undefined };
  const load = async (): Promise<XWidgets> => {
    try {
      return await loadScriptWidgets(src, readyTimeoutMs);
    } catch (error) {
      cache.promise = undefined;
      throw error;
    }
  };

  return () => {
    const widgets = currentWidgets();
    if (widgets !== undefined) return Promise.resolve(widgets);
    cache.promise ??= load();
    return cache.promise;
  };
};

export const loadXWidgets = createXWidgetsLoader(X_WIDGETS_SRC);
