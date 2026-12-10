import { afterEach, describe, expect, it, vi } from 'vitest';

import { READY_TIMEOUT_MS, XWidgetsLoadError, createXWidgetsLoader } from './load-widgets';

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

// widgets.js が読み込まれても twttr.ready が永遠に呼ばれないと、共有の in-flight promise が
// pending のまま残り、以後のすべての埋め込みが詰まる。READY_TIMEOUT_MS で打ち切る。
describe('createXWidgetsLoader: twttr.ready timeout', () => {
  const NEVER_READY = 'window.twttr = { ready: function () {} };';

  // 注入した script の load を待つ。loader 自身の load listener が先に登録されているので、
  // これが解決した時点で loader は twttr.ready の待機(とタイマー)に入っている。
  const scriptLoaded = (src: string): Promise<void> => {
    const element = [...document.querySelectorAll('script')].find((candidate) => candidate.getAttribute('src') === src);
    if (element === undefined) throw new Error('script was not injected');
    return new Promise((resolve) => element.addEventListener('load', () => resolve(), { once: true }));
  };

  afterEach(() => {
    vi.useRealTimers();
    Reflect.deleteProperty(window, 'twttr');
    Reflect.deleteProperty(window, '__xLoads');
    for (const element of document.querySelectorAll('script[src^="data:"]')) element.remove();
  });

  it('defaults to 10 seconds', () => {
    expect(READY_TIMEOUT_MS).toBe(10_000);
  });

  it('rejects with XWidgetsLoadError after the timeout, removes its script, and retries on the next call', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const src = script(NEVER_READY);
    const load = createXWidgetsLoader(src);

    const first = load();
    const firstRejected = expect(first).rejects.toBeInstanceOf(XWidgetsLoadError);
    await scriptLoaded(src);
    expect(vi.getTimerCount()).toBe(1);

    await vi.advanceTimersByTimeAsync(READY_TIMEOUT_MS - 1);
    expect(
      await Promise.race([
        first.then(
          () => 'settled',
          () => 'settled',
        ),
        Promise.resolve('pending'),
      ]),
    ).toBe('pending');

    await vi.advanceTimersByTimeAsync(1);
    await firstRejected;
    expect(scriptsWith(src)).toBe(0);

    const second = load();
    const secondRejected = expect(second).rejects.toBeInstanceOf(XWidgetsLoadError);
    await scriptLoaded(src);
    await vi.advanceTimersByTimeAsync(READY_TIMEOUT_MS);
    await secondRejected;
    expect(loads()).toBe(2);
  });

  it('honours an injected timeout and clears the timer once twttr.ready fires', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const src = script('window.twttr = { ready: function (callback) { window.__xReady = callback; } };');
    const load = createXWidgetsLoader(src, { readyTimeoutMs: 50 });

    const pending = load();
    await scriptLoaded(src);
    expect(vi.getTimerCount()).toBe(1);
    const twttr: unknown = Reflect.get(window, 'twttr');
    if (typeof twttr !== 'object' || twttr === null) throw new Error('twttr was not defined');
    Reflect.set(twttr, 'widgets', { createTweet: () => Promise.resolve(undefined) });
    const ready = Reflect.get(window, '__xReady');
    if (typeof ready !== 'function') throw new Error('twttr.ready was not called');
    ready();

    const widgets = await pending;
    expect(typeof widgets.createTweet).toBe('function');
    expect(vi.getTimerCount()).toBe(0);
    Reflect.deleteProperty(window, '__xReady');
  });

  it('rejects after an injected short timeout', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const src = script(NEVER_READY);
    const pending = createXWidgetsLoader(src, { readyTimeoutMs: 50 })();
    const rejected = expect(pending).rejects.toThrow('did not fire within 50ms');
    await scriptLoaded(src);
    await vi.advanceTimersByTimeAsync(50);
    await rejected;
  });
});
