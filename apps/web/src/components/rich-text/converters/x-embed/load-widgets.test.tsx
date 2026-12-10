import { afterEach, describe, expect, it } from 'vitest';

import { XWidgetsLoadError, createXWidgetsLoader } from './load-widgets';

// No network: each "widgets.js" is a data: URL script that defines (or fails to define)
// `window.twttr`, counting its own evaluations in `window.__xLoads`.
const script = (body: string): string => `data:text/javascript,${encodeURIComponent(`window.__xLoads = (window.__xLoads || 0) + 1; ${body}`)}`;

const WIDGETS = 'window.twttr = { widgets: { createTweet: function () { return Promise.resolve(undefined); } } };';

const loads = (): unknown => Reflect.get(window, '__xLoads');

const scriptsWith = (src: string): number => [...document.querySelectorAll('script')].filter((element) => element.getAttribute('src') === src).length;

describe('createXWidgetsLoader', () => {
  afterEach(() => {
    Reflect.deleteProperty(window, 'twttr');
    Reflect.deleteProperty(window, '__xLoads');
    for (const element of document.querySelectorAll('script[src^="data:"], script[src^="blob:"]')) element.remove();
  });

  it('injects one async utf-8 script and resolves with twttr.widgets', async () => {
    const src = script(WIDGETS);
    const widgets = await createXWidgetsLoader(src)();
    expect(typeof widgets.createTweet).toBe('function');
    const element = document.querySelector(`script[src="${src}"]`);
    expect(element?.hasAttribute('async')).toBe(true);
    expect(element?.getAttribute('charset')).toBe('utf-8');
  });

  it('injects the script only once for concurrent and later callers', async () => {
    const src = script(WIDGETS);
    const load = createXWidgetsLoader(src);
    const [a, b] = await Promise.all([load(), load()]);
    const c = await load();
    expect(a).toBe(b);
    expect(c).toBe(a);
    expect(scriptsWith(src)).toBe(1);
    expect(loads()).toBe(1);
  });

  it('waits for twttr.ready when widgets.js exposes it', async () => {
    const src = script('window.twttr = { ready: function (callback) { setTimeout(function () { window.twttr.widgets = { createTweet: function () {} }; callback(window.twttr); }, 10); } };');
    const widgets = await createXWidgetsLoader(src)();
    expect(typeof widgets.createTweet).toBe('function');
  });

  it('does not inject anything when twttr.widgets is already on the page', async () => {
    const createTweet = async () => undefined;
    Reflect.set(window, 'twttr', { widgets: { createTweet } });
    const src = script(WIDGETS);
    const widgets = await createXWidgetsLoader(src)();
    expect(widgets.createTweet).toBe(createTweet);
    expect(scriptsWith(src)).toBe(0);
  });

  it('rejects when the script loads but defines no widgets, and retries on the next call', async () => {
    const src = script('');
    const load = createXWidgetsLoader(src);
    await expect(load()).rejects.toBeInstanceOf(XWidgetsLoadError);
    await expect(load()).rejects.toBeInstanceOf(XWidgetsLoadError);
    expect(loads()).toBe(2);
  });

  it('rejects and removes its script when the script fails to load', async () => {
    const src = URL.createObjectURL(new Blob(['void 0'], { type: 'text/javascript' }));
    URL.revokeObjectURL(src);
    await expect(createXWidgetsLoader(src)()).rejects.toBeInstanceOf(XWidgetsLoadError);
    expect(scriptsWith(src)).toBe(0);
  });
});
