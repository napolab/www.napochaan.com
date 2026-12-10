import { afterEach, describe, expect, it } from 'vitest';

import { isFamilyRegistered } from './index';

// The platform facts <title-font-swap> relies on, against the real document.fonts
// (no stub): an unregistered family reports "nothing to load", and a face declared
// in a stylesheet is visible to the registered probe only once that sheet applies.
const PROBE = 'Title Font Swap Probe';

const appendFaceSheet = (media: string) => {
  const style = document.createElement('style');
  style.media = media;
  style.textContent = `@font-face { font-family: '${PROBE}'; src: url('/__title-font-swap-probe.woff2') format('woff2'); }`;
  document.head.appendChild(style);
  return style;
};

afterEach(() => {
  for (const style of document.head.querySelectorAll('style[media]')) style.remove();
});

describe('document.fonts (title-font-swap platform facts)', () => {
  it('reports an unregistered family as already loaded and loads no face for it', async () => {
    expect(document.fonts.check(`500 16px "${PROBE}"`, 'あ')).toBe(true);
    expect(await document.fonts.load(`500 16px "${PROBE}"`, 'あ')).toEqual([]);
  });

  it('registers a stylesheet face only once its media applies', () => {
    const style = appendFaceSheet('print');
    expect(isFamilyRegistered(document.fonts, PROBE)).toBe(false);
    style.media = 'all';
    expect(isFamilyRegistered(document.fonts, PROBE)).toBe(true);
    expect(document.fonts.check(`500 16px "${PROBE}"`, 'あ')).toBe(false);
  });
});
