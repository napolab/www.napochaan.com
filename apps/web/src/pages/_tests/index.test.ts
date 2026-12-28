import { beforeEach, describe, expect, it, vi } from 'vitest';

import HomePage from '../index.astro';
import { ORIGIN, renderPage } from '../../test-utils/astro-container';
import { CLIENT_LEAF_ISLANDS, mainIslandsOf } from '../../test-utils/island-parity';
import { jsonLDOf } from '../../test-utils/json-ld';

const findHome = vi.hoisted(() => vi.fn());

vi.mock('@lib/cms/home', () => ({ findHome }));
vi.mock('@utils/request-url', () => ({ getRequestOrigin: async () => ORIGIN }));
vi.mock('@lib/cms/news', () => ({
  findLatestNews: vi.fn(async () => [
    { id: 'n1', slug: 'internal-news', date: '2026.06.01', category: 'event', title: 'internal news title' },
    { id: 'n2', slug: 'external-news', date: '2026.05.01', category: 'info', title: 'external news title', url: 'https://example.com/ext' },
  ]),
}));
vi.mock('@lib/cms/works', () => ({
  findWorksList: vi.fn(async () =>
    ['a', 'b', 'c', 'd'].map((slug, index) => ({ id: slug, slug: `work-${slug}`, no: `0${index + 1}`, title: `work title ${slug}`, type: 'flyer', year: 2024, date: '2024-03-15' })),
  ),
}));
vi.mock('@lib/cms/logs', () => ({ findLogList: vi.fn(async () => [{ id: 'l1', title: 'log entry title', date: '2025-01-10', meta: 'Tokyo' }]) }));
vi.mock('@lib/cms/gallery', () => ({ findGalleryList: vi.fn(async () => [{ id: 'g1', src: '/media/g1.jpg', width: 800, height: 600, alt: 'gallery photo one', caption: 'flyer' }]) }));
vi.mock('@lib/cms/blog', () => ({
  findBlogList: vi.fn(async () =>
    ['1', '2', '3', '4'].map((id) => ({ id, slug: `post-${id}`, index: `0${id}`, title: `post title ${id}`, readMin: 3, date: '2026-01-0' + id, excerpt: `excerpt ${id}` })),
  ),
}));
vi.mock('../../features/log/lib/fetch-external-posts', () => ({ fetchExternalPosts: vi.fn(async () => []) }));

const copy = { kicker: 'KK', name: 'nm', lead: 'LEAD', sub: 'SUB', skills: ['Astro'], now: 'NOW', likes: 'LIKES', wants: 'WANTS', statement: 'STATEMENT' };

const render = async (): Promise<string> => (await renderPage(HomePage, '/')).text();

describe('/ (home) copy', () => {
  it('renders the Hero and $ whoami copy from the home global', async () => {
    findHome.mockResolvedValue(copy);
    const html = await render();
    for (const text of ['KK', 'LEAD', 'SUB', 'NOW', 'LIKES', 'WANTS', 'STATEMENT', 'Astro']) expect(html).toContain(text);
  });

  it('falls back to the built-in copy when the global is missing or the CMS call fails', async () => {
    for (const setup of [() => findHome.mockResolvedValue(undefined), () => findHome.mockRejectedValue(new Error('boom'))]) {
      setup();
      const html = await render();
      expect(html).toContain('さまざまな「破壊」、承っております。');
      expect(html).toContain('も～っと！ドパガキ');
      expect(html).toContain('見たことのない楽しいことを、持てる技術ぜんぶで。');
      expect(html).toContain('そのまま伝わるより、少し解釈が変わって届いてほしくて。');
    }
  });
});

describe('/ (home)', () => {
  beforeEach(() => {
    findHome.mockResolvedValue(undefined);
  });

  it('uses the home title and the home description', async () => {
    const html = await render();
    expect(html).toContain('<title>napochaan — DJ・VJ・グラフィック・デジタル制作</title>');
    expect(html).toContain(
      '<meta name="description" content="DJ・VJ・グラフィック・デジタル制作を行う napochaan の個人サイト。出演・リリース・制作実績(works)、お知らせ、ブログ、活動ログ、ギャラリーをまとめています。"',
    );
    expect(html).toContain('<link rel="canonical" href="http://localhost:8788"');
  });

  it('renders one main#main-content with the visually hidden h1 as the only h1', async () => {
    const html = await render();
    expect(html.match(/<main[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<main id="main-content" class="[^"]+">\s*<h1 class="[^"]+">napochaan — DJ・VJ・グラフィック・デジタル<\/h1>/);
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
  });

  it('renders every home section in Next order', async () => {
    const html = await render();
    const order = ['5470009', 'id="about"', 'internal news title', 'id="works"', 'id="log"', 'id="gallery"', 'id="blog"'].map((needle) => html.indexOf(needle));
    expect(order.every((position) => position >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it('links news to the external url when set, else the detail page', async () => {
    const html = await render();
    expect(html).toContain('href="/news/internal-news"');
    expect(html).toContain('href="https://example.com/ext"');
  });

  it('teases the first three works and posts', async () => {
    const html = await render();
    // Works also feed the log timeline, so scope to the works table's rendered links.
    const works = html.slice(html.indexOf('id="works"'), html.indexOf('id="log"'));
    expect(works).toContain('href="/works/work-c"');
    expect(works).not.toContain('href="/works/work-d"');
    expect(html).toContain('href="/blog/post-3"');
    expect(html).not.toContain('href="/blog/post-4"');
  });

  it('hydrates only client leaves inside main, never a section or the landmark itself', async () => {
    const html = await render();
    const islands = mainIslandsOf(html);
    expect(islands.length).toBeGreaterThan(0);
    expect(islands.filter((name) => !CLIENT_LEAF_ISLANDS.has(name))).toEqual([]);
    const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
    expect(main).not.toMatch(/<astro-island [^>]*>\s*<(section|header)[\s>]/);
  });
  it('sends Link headers pointing agents at llms.txt (describedby) and the sitemap', async () => {
    const response = await renderPage(HomePage, '/');
    expect(response.headers.get('link')).toBe(
      '</llms.txt>; rel="describedby"; type="text/plain", </sitemap.xml>; rel="sitemap"; type="application/xml", </.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/ai-catalog+json", </.well-known/ard.json>; rel="ard"; type="application/ai-catalog+json", </.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
    );
  });

  it('gives the home page the default OG card image (is-agentic flags a missing og:image)', async () => {
    const html = await render();
    expect(html).toContain('<meta property="og:image" content="http://localhost:8788/og-default.png">');
    expect(html).toContain('<meta name="twitter:image" content="http://localhost:8788/og-default.png">');
  });

  it('describes the site and its owner as WebSite + Person JSON-LD', async () => {
    const [graph] = jsonLDOf(await render());
    expect(graph).toMatchObject({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          url: 'http://localhost:8788',
          name: 'napochaan',
          description: 'DJ・VJ・グラフィック・デジタル制作を行う napochaan の個人サイト。出演・リリース・制作実績(works)、お知らせ、ブログ、活動ログ、ギャラリーをまとめています。',
        },
        {
          '@type': 'Person',
          name: 'napochaan',
          alternateName: ['naporitan', 'naporin'],
          sameAs: [
            'https://x.com/naporin24690',
            'https://github.com/naporin0624',
            'https://zenn.dev/naporin24690',
            'https://booth2booth.com',
            'https://projectprisma.club',
            'https://www.studiognu.org',
          ],
        },
      ],
    });
  });
});
