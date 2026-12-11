import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import post20 from '@utils/x-embed/reserve/fixtures/20.json';
import post2126591228733177925 from '@utils/x-embed/reserve/fixtures/2126591228733177925.json';

import ColophonPage from '../colophon.astro';
import { colophon } from '../../features/colophon/content';
import { ORIGIN, renderPage } from '../../test-utils/astro-container';
import { jsonLDOf } from '../../test-utils/json-ld';
import { CLIENT_LEAF_ISLANDS, mainIslandsOf } from '../../test-utils/island-parity';
import { stubXSyndication } from '../../test-utils/x-syndication';

vi.mock('@utils/request-url', () => ({ getRequestOrigin: async () => ORIGIN }));

// The RichText demo embeds two X posts; their reserved heights come from fixtures.
beforeEach(() => {
  stubXSyndication({ '20': post20, '2126591228733177925': post2126591228733177925 });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const render = async (): Promise<string> => (await renderPage(ColophonPage, '/colophon')).text();

describe('/colophon', () => {
  it('emits a BreadcrumbList', async () => {
    const nodes = jsonLDOf(await render());
    expect(nodes).toContainEqual(
      expect.objectContaining({
        '@type': 'BreadcrumbList',
        itemListElement: [expect.objectContaining({ name: 'home' }), expect.objectContaining({ name: 'colophon', item: 'http://localhost:8788/colophon' })],
      }),
    );
  });

  it('titles the page from the colophon content', async () => {
    const html = await render();
    expect(html).toContain('<title>colophon — napochaan</title>');
    expect(html).toContain('<meta name="description" content="Are you really seeing me?"');
    expect(html).toContain('<link rel="canonical" href="http://localhost:8788/colophon"');
  });

  it('renders the page header h1 as the only h1 inside main#main-content', async () => {
    const html = await render();
    expect(html).toMatch(/<main id="main-content" class="[^"]+">/);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it('renders a catalog cell (h3) for every component in the content', async () => {
    const html = await render();
    for (const item of colophon.components.items) {
      expect(html).toContain(`>${item.name}</h3>`);
    }
  });

  it('renders the four numbered sections', async () => {
    const html = await render();
    for (const heading of ['concept', 'ui', 'stack', 'source']) {
      expect(html).toMatch(new RegExp(`<h2[^>]*>${heading}</h2>`));
    }
  });

  // Every demo that carries an href sits inside the <no-action> element (colophon rule).
  const NO_ACTION_DEMOS = ['RichText', 'NewsRow', 'Link', 'Pagination', 'Breadcrumbs', 'FeedLink', 'ShareBar', 'BackToIndex', 'QuoteShare'];

  // The stage markup of one catalog cell.
  const stageOf = (html: string, name: string): string => {
    const start = html.indexOf(`>${name}</h3>`);
    return html.slice(start, html.indexOf('</article>', start));
  };

  it.each(NO_ACTION_DEMOS)('wraps the %s demo in the <no-action> element', async (name) => {
    const html = await render();
    expect(stageOf(html, name)).toMatch(/<div class="[^"]+"><no-action class="[^"]+">/);
  });

  it('reserves the height of both X post demos (text-only and quote + video)', async () => {
    const stage = stageOf(await render(), 'RichText');
    expect(stage).toMatch(/<x-embed [^>]*status-id="20" data-reserve style="[^"]*--x-embed-media-ratio: 0"/);
    expect(stage).toMatch(/<x-embed [^>]*status-id="2126591228733177925" data-reserve style="[^"]*--x-embed-media-ratio: 1"/);
  });

  it('ships no NoAction island (the wrapper is a custom element)', async () => {
    const html = await render();
    expect(html).not.toContain('component-export="NoAction"');
  });

  it('renders a non-empty stage for every catalog demo', async () => {
    const html = await render();
    for (const item of colophon.components.items) {
      expect(stageOf(html, item.name), item.name).toMatch(/<div class="[^"]*ov_clip[^"]*">\s*<[a-z]/);
    }
  });

  it('hydrates only client leaves inside main', async () => {
    const html = await render();
    expect(mainIslandsOf(html).filter((name) => !CLIENT_LEAF_ISLANDS.has(name))).toEqual([]);
  });

  it('loads the editorial Gallery demo client-only, with the loading annotation as fallback', async () => {
    const html = await render();
    expect(html.match(/client="only"/g)).toHaveLength(1);
    // Astro writes the fallback once in place and once in its swap <template>.
    expect(html.match(/<template data-astro-template="fallback"><span slot="fallback"[^>]*>\s*loading gallery…/g)).toHaveLength(1);
  });

  it('server-renders the GalleryArchive demo through its .astro twin (only the lightboxes / blank labels hydrate)', async () => {
    const stage = stageOf(await render(), 'GalleryArchive');
    expect(stage).toMatch(/<ul [^>]*data-gallery/);
    expect(stage).not.toContain('GalleryArchiveIsland');
    expect(stage).toContain('component-export="LightboxIsland"');
  });

  it('renders the Divider demo as static separators (no island)', async () => {
    const stage = stageOf(await render(), 'Divider');
    expect(stage.match(/role="separator"/g)).toHaveLength(2);
    expect(stage).not.toContain('<astro-island');
  });

  // The two shell demos run the same custom-element drivers as the site (no React):
  // GameOfLife on its own engine, CursorPresence on the socket-free sample visitors.
  it('runs the GameOfLife demo as an isolated-engine <game-of-life> element (no island)', async () => {
    const stage = stageOf(await render(), 'GameOfLife');
    expect(stage).toMatch(/<div class="[^"]+"><game-of-life class="[^"]+" engine="isolated"><canvas /);
    expect(stage).not.toContain('<astro-island');
  });

  it('runs the CursorPresence demo as a <cursor-presence-demo> element (no island)', async () => {
    const stage = stageOf(await render(), 'CursorPresence');
    expect(stage).toMatch(/<cursor-presence-demo class="[^"]+"><div class="[^"]+"><canvas /);
    expect(stage).not.toContain('<astro-island');
  });
});
