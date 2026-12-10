import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FONT_FACES_LINK_ATTRIBUTE, TITLE_JP_FAMILY } from '@themes/font-vars';

import { TITLE_FONT_SWAP_TAG, defineTitleFontSwapElement } from './element';

// A stand-in for document.fonts: which families are registered, whether check() says
// the text's faces are loaded, and a controllable load().
type FakeFonts = {
  faces: { family: string }[];
  check: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  [Symbol.iterator]: () => Iterator<{ family: string }>;
};

const fakeFonts = ({ registered, loaded }: { registered: boolean; loaded: boolean }): FakeFonts => {
  const fonts: FakeFonts = {
    faces: registered ? [{ family: `"${TITLE_JP_FAMILY}"` }] : [],
    check: vi.fn(() => loaded),
    load: vi.fn(),
    [Symbol.iterator]: () => fonts.faces[Symbol.iterator](),
  };
  return fonts;
};

const stubFonts = (fonts: FakeFonts) => {
  vi.spyOn(document, 'fonts', 'get').mockReturnValue(fonts as unknown as FontFaceSet);
};

const TITLE = 'midi で VJ の mapping をつくる';

// The markup page-header.astro renders for a tight title.
const mount = () => {
  const host = document.createElement('div');
  host.innerHTML = `<${TITLE_FONT_SWAP_TAG}><h1 data-tracking="tight">${TITLE}</h1></${TITLE_FONT_SWAP_TAG}>`;
  document.body.appendChild(host);
  const h1 = host.querySelector('h1');
  if (h1 === null) throw new Error('mount failed');
  return { host, h1 };
};

// The non-blocking font-faces.css link site-layout.astro renders (still print-media).
const mountFontFacesLink = () => {
  const link = document.createElement('link');
  link.setAttribute(FONT_FACES_LINK_ATTRIBUTE, '');
  link.media = 'print';
  document.head.appendChild(link);
  return link;
};

const deferred = <T,>() => {
  const handlers: { resolve: (value: T) => void; reject: (reason: unknown) => void } = { resolve: () => {}, reject: () => {} };
  const promise = new Promise<T>((resolve, reject) => {
    handlers.resolve = resolve;
    handlers.reject = reject;
  });
  return { promise, ...handlers };
};

const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
};

beforeEach(() => {
  defineTitleFontSwapElement();
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
  for (const link of document.head.querySelectorAll(`[${FONT_FACES_LINK_ATTRIBUTE}]`)) link.remove();
});

describe('<title-font-swap>', () => {
  it('marks the title ready synchronously when its faces are already loaded (warm cache)', () => {
    const fonts = fakeFonts({ registered: true, loaded: true });
    stubFonts(fonts);
    const { h1 } = mount();
    expect(h1.getAttribute('data-font')).toBe('ready');
    expect(fonts.check).toHaveBeenCalledWith(expect.stringContaining(`"${TITLE_JP_FAMILY}"`), TITLE);
    expect(fonts.load).not.toHaveBeenCalled();
  });

  it('loads every face the text needs and only then marks the title ready, in one step', async () => {
    const fonts = fakeFonts({ registered: true, loaded: false });
    const pending = deferred<FontFace[]>();
    fonts.load.mockReturnValue(pending.promise);
    stubFonts(fonts);
    const { h1 } = mount();
    expect(fonts.load).toHaveBeenCalledWith(expect.stringContaining(`"${TITLE_JP_FAMILY}"`), TITLE);
    expect(h1.hasAttribute('data-font')).toBe(false);
    pending.resolve([{} as FontFace]);
    await settle();
    expect(h1.getAttribute('data-font')).toBe('ready');
  });

  it('stays on the fallback when the load fails', async () => {
    const fonts = fakeFonts({ registered: true, loaded: false });
    fonts.load.mockRejectedValue(new Error('network'));
    stubFonts(fonts);
    const { h1 } = mount();
    await settle();
    expect(h1.hasAttribute('data-font')).toBe(false);
  });

  it('stays on the fallback when the load matched no face', async () => {
    const fonts = fakeFonts({ registered: true, loaded: false });
    fonts.load.mockResolvedValue([]);
    stubFonts(fonts);
    const { h1 } = mount();
    await settle();
    expect(h1.hasAttribute('data-font')).toBe(false);
  });

  it('waits for the font-faces stylesheet before asking, then retries once', async () => {
    const fonts = fakeFonts({ registered: false, loaded: true });
    fonts.load.mockResolvedValue([{} as FontFace]);
    stubFonts(fonts);
    const link = mountFontFacesLink();
    const { h1 } = mount();
    // Unregistered: check() is true for "nothing to load", which must not count.
    expect(h1.hasAttribute('data-font')).toBe(false);
    expect(fonts.load).not.toHaveBeenCalled();

    // The layout's inline onload flips the media; the rules register.
    link.media = 'all';
    fonts.faces.push({ family: `"${TITLE_JP_FAMILY}"` });
    fonts.check.mockReturnValue(false);
    link.dispatchEvent(new Event('load'));
    await settle();
    expect(fonts.load).toHaveBeenCalledOnce();
    expect(h1.getAttribute('data-font')).toBe('ready');
  });

  it('stays on the fallback when the faces never register', async () => {
    const fonts = fakeFonts({ registered: false, loaded: true });
    stubFonts(fonts);
    const link = mountFontFacesLink();
    const { h1 } = mount();
    link.dispatchEvent(new Event('load'));
    await settle();
    expect(h1.hasAttribute('data-font')).toBe(false);
    expect(fonts.load).not.toHaveBeenCalled();
  });

  it('stays on the fallback without a font-faces link to wait for', () => {
    const fonts = fakeFonts({ registered: false, loaded: true });
    stubFonts(fonts);
    const { h1 } = mount();
    expect(h1.hasAttribute('data-font')).toBe(false);
  });

  it('stops waiting once removed from the page', async () => {
    const fonts = fakeFonts({ registered: false, loaded: false });
    stubFonts(fonts);
    const link = mountFontFacesLink();
    const { host } = mount();
    host.remove();
    fonts.faces.push({ family: `"${TITLE_JP_FAMILY}"` });
    link.dispatchEvent(new Event('load'));
    await settle();
    expect(fonts.load).not.toHaveBeenCalled();
  });
});
