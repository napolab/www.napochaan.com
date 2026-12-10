import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { X_EMBED_TAG, defineXEmbedElement } from './element';
import { XWidgetsLoadError, loadXWidgets } from './load-widgets';

// loadXWidgets だけ差し替え、XWidgetsLoadError は本物を残す(element が instanceof で振り分ける)。
vi.mock('./load-widgets', async (importOriginal) => ({ ...(await importOriginal<typeof import('./load-widgets')>()), loadXWidgets: vi.fn() }));

// A controllable IntersectionObserver: the real one fires on its own in the test
// page, so "nothing loads before the post nears the viewport" needs a fake.
class FakeIntersectionObserver {
  static instances: FakeIntersectionObserver[] = [];

  readonly targets: Element[] = [];

  disconnected = false;

  constructor(
    readonly callback: IntersectionObserverCallback,
    readonly options: IntersectionObserverInit | undefined,
  ) {
    FakeIntersectionObserver.instances.push(this);
  }

  observe(target: Element) {
    this.targets.push(target);
  }

  unobserve() {}

  disconnect() {
    this.disconnected = true;
  }

  takeRecords() {
    return [];
  }

  trigger(isIntersecting = true) {
    const entries = this.targets.map((target) => ({ target, isIntersecting }) as unknown as IntersectionObserverEntry);
    this.callback(entries, this as unknown as IntersectionObserver);
  }
}

const lastObserver = (): FakeIntersectionObserver => {
  const observer = FakeIntersectionObserver.instances.at(-1);
  if (observer === undefined) throw new Error('no IntersectionObserver was created');
  return observer;
};

// The markup x-embed.astro renders.
const mount = (statusID = '20') => {
  const host = document.createElement('div');
  host.innerHTML = `<${X_EMBED_TAG} status-id="${statusID}"><figure><div data-x-embed-target=""><a href="https://x.com/jack/status/${statusID}" data-x-embed-fallback="">@jack のポストを X で見る</a></div></figure></${X_EMBED_TAG}>`;
  document.body.appendChild(host);
  const element = host.querySelector(X_EMBED_TAG);
  const figure = host.querySelector('figure');
  const target = host.querySelector('[data-x-embed-target]');
  if (element === null || figure === null || !(target instanceof HTMLElement)) throw new Error('mount failed');
  return { host, element, figure, target };
};

const widgetsWith = (createTweet: (statusID: string, target: HTMLElement) => Promise<HTMLElement | undefined>) => ({ createTweet: vi.fn(createTweet) });

describe('<x-embed>', () => {
  beforeEach(() => {
    defineXEmbedElement();
    FakeIntersectionObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.mocked(loadXWidgets).mockReset();
    document.body.replaceChildren();
  });

  it('observes its figure (the element itself has no box) with a 600px margin and loads nothing yet', () => {
    const { figure } = mount();
    const observer = lastObserver();
    expect(observer.targets).toEqual([figure]);
    expect(observer.options?.rootMargin).toBe('600px 0px');
    expect(loadXWidgets).not.toHaveBeenCalled();
  });

  it('does nothing when the observed figure is not intersecting', () => {
    mount();
    lastObserver().trigger(false);
    expect(loadXWidgets).not.toHaveBeenCalled();
  });

  it('on intersection loads widgets.js once, mounts the post into the target and marks the figure ready', async () => {
    const widgets = widgetsWith(async (_, target) => target.appendChild(document.createElement('div')));
    vi.mocked(loadXWidgets).mockResolvedValue(widgets);
    const { figure, target } = mount('1234567890123456789');
    const observer = lastObserver();
    observer.trigger();

    await expect.poll(() => figure.getAttribute('data-state')).toBe('ready');
    expect(observer.disconnected).toBe(true);
    expect(loadXWidgets).toHaveBeenCalledTimes(1);
    expect(widgets.createTweet).toHaveBeenCalledWith('1234567890123456789', target, { dnt: true, conversation: 'none', lang: 'ja', align: 'center', theme: 'light' });
  });

  it('marks the figure error (fallback stays) silently when the post cannot be shown (deleted / protected)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(loadXWidgets).mockResolvedValue(widgetsWith(async () => undefined));
    const { figure } = mount();
    lastObserver().trigger();

    await expect.poll(() => figure.getAttribute('data-state')).toBe('error');
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  // 拡張機能のブロックやオフラインは閲覧者側の事情なので warn、それ以外は不具合として error。
  it('warns with the status id and marks the figure error when widgets.js cannot be loaded', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cause = new XWidgetsLoadError('failed to load widgets.js');
    vi.mocked(loadXWidgets).mockRejectedValue(cause);
    const { figure } = mount('1234567890123456789');
    lastObserver().trigger();

    await expect.poll(() => figure.getAttribute('data-state')).toBe('error');
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.join(' ')).toContain('1234567890123456789');
    expect(warn.mock.calls[0]).toContain(cause);
    expect(error).not.toHaveBeenCalled();
  });

  it('logs an error with the status id and marks the figure error on any other failure', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const cause = new TypeError('createTweet blew up');
    vi.mocked(loadXWidgets).mockResolvedValue(
      widgetsWith(async () => {
        throw cause;
      }),
    );
    const { figure } = mount('42');
    lastObserver().trigger();

    await expect.poll(() => figure.getAttribute('data-state')).toBe('error');
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0]?.join(' ')).toContain('42');
    expect(error.mock.calls[0]).toContain(cause);
    expect(warn).not.toHaveBeenCalled();
  });

  it('logs an error when the loader rejects with a non-load error', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(loadXWidgets).mockRejectedValue(new Error('unexpected'));
    const { figure } = mount();
    lastObserver().trigger();

    await expect.poll(() => figure.getAttribute('data-state')).toBe('error');
    expect(error).toHaveBeenCalledOnce();
  });

  it('renders immediately when IntersectionObserver is unavailable', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    vi.mocked(loadXWidgets).mockResolvedValue(widgetsWith(async () => document.createElement('div')));
    const { figure } = mount();

    await expect.poll(() => figure.getAttribute('data-state')).toBe('ready');
  });

  it('stops observing when removed before the post nears the viewport', () => {
    const { host } = mount();
    const observer = lastObserver();
    host.remove();
    expect(observer.disconnected).toBe(true);
    expect(loadXWidgets).not.toHaveBeenCalled();
  });

  it('does not render twice when moved after rendering', async () => {
    const widgets = widgetsWith(async () => document.createElement('div'));
    vi.mocked(loadXWidgets).mockResolvedValue(widgets);
    const { host, element, figure } = mount();
    lastObserver().trigger();
    await expect.poll(() => figure.getAttribute('data-state')).toBe('ready');

    const observers = FakeIntersectionObserver.instances.length;
    host.appendChild(element);
    expect(FakeIntersectionObserver.instances).toHaveLength(observers);
    expect(widgets.createTweet).toHaveBeenCalledTimes(1);
  });

  it('mounts each post on the page with its own status id', async () => {
    const widgets = widgetsWith(async () => document.createElement('div'));
    vi.mocked(loadXWidgets).mockResolvedValue(widgets);
    const first = mount('1');
    const second = mount('2');
    for (const observer of FakeIntersectionObserver.instances) observer.trigger();

    await expect.poll(() => [first.figure.getAttribute('data-state'), second.figure.getAttribute('data-state')]).toEqual(['ready', 'ready']);
    expect(widgets.createTweet.mock.calls.map(([statusID]) => statusID)).toEqual(['1', '2']);
  });
});
