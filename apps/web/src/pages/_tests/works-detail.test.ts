import { describe, expect, it, vi } from 'vitest';

import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

import { blogFeed } from './blog-fixtures';
import { expectedVideoNodes, videoBody } from './video-fixtures';
import { findWorkFixture, worksFeed } from './works-fixtures';
import NotFoundPage from '../404.astro';
import WorkDetailPage from '../works/[slug].astro';
import { ORIGIN, renderPage } from '../../test-utils/astro-container';
import { CLIENT_LEAF_ISLANDS, mainIslandsOf, mainLeafElementsOf } from '../../test-utils/island-parity';
import { jsonLDOf } from '../../test-utils/json-ld';

const linkingBody: SerializedEditorState = JSON.parse(
  JSON.stringify({ root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'link', fields: { url: '/works/a.b' }, children: [{ type: 'text', text: 'x' }] }] }] } }),
);
const relatedBlogFeed = blogFeed.map((post) => (post.slug === 'a.b' ? { ...post, title: 'Making of Dotted', body: linkingBody } : post));

vi.mock('@utils/request-url', () => ({ getRequestOrigin: async () => ORIGIN }));
vi.mock('@lib/cms/blog', () => ({ findBlogList: vi.fn(async () => relatedBlogFeed) }));
vi.mock('@lib/cms/works', () => ({
  findWorksList: vi.fn(async () => worksFeed),
  findWorkBySlug: vi.fn(async (slug: string) => (slug === 'with-video' ? { ...(await findWorkFixture('a.b')), slug, body: videoBody } : findWorkFixture(slug))),
}));

const render = async (slug: string): Promise<Response> => {
  vi.stubEnv('BASE_URL', 'https://napochaan.com');

  return renderPage(WorkDetailPage, `/works/${slug}`, { '/404': NotFoundPage }, { slug });
};

describe('/works/[slug]', () => {
  it('emits the detail metadata and the Next og:image path (type / size, twitter inherits)', async () => {
    const html = await (await render('a.b')).text();
    expect(html).toContain('<title>Dotted Work — napochaan</title>');
    expect(html).toContain('<meta name="description" content="a dotted work"');
    expect(html).toContain('<link rel="canonical" href="http://localhost:8788/works/a.b"');
    expect(html).toContain('<link rel="alternate" type="text/markdown" href="http://localhost:8788/works/a.b.md" title="Dotted Work"');
    expect(html).toContain('<meta property="og:image" content="http://localhost:8788/works/a.b/opengraph-image-apsyht"');
    expect(html).toContain('<meta property="og:image:type" content="image/png"');
    expect(html).toContain('<meta name="twitter:image" content="http://localhost:8788/works/a.b/opengraph-image-apsyht"');
    expect(html).not.toContain('/og-default.png');
  });

  it('renders the header, the work body, related works, share bar and nav inside one main', async () => {
    const html = await (await render('a.b')).text();
    expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
    expect(html).toMatch(/<h1[^>]*data-tracking="tight"[^>]*>Dotted Work<\/h1>/);
    expect(html).toMatch(/<section class="[^"]+" aria-label="work detail">/);
    expect(html).toContain('production / 2026');
    expect(html).toContain('production · 2026');
    expect(html).toMatch(/<h2 id="first-section"/);
    expect(html).toMatch(/<hr class="[^"]+"/);
    expect(html).toContain('related / 関連');
    expect(html).toContain('href="/works/work-2"');
    expect(html).toMatch(/<nav [^>]*aria-label="works pagination"/);
    expect(html).toContain('href="/works/work-1"');
  });

  it('hydrates only client leaves (QuoteShare; ShareBar is the <share-bar> element); RelatedWorks and AdjacentNav are static', async () => {
    const html = await (await render('a.b')).text();
    const islands = mainIslandsOf(html);
    expect(islands.filter((name) => !CLIENT_LEAF_ISLANDS.has(name))).toEqual([]);
    expect(islands).toContain('QuoteShareIsland');
    expect(mainLeafElementsOf(html).filter((tag) => tag === 'share-bar')).toHaveLength(1);
    expect(islands).not.toContain('RelatedWorksIsland');
    expect(islands).not.toContain('AdjacentNavIsland');
  });

  it('tops the related rail up with other works when none shares the type', async () => {
    const html = await (await render('work-52')).text();
    expect(html).toContain('support · 2025');
    expect(html).toContain('related / 関連');
    const region = html.match(/<section [^>]*data-link-location="related"[\s\S]*?<\/section>/)?.[0] ?? '';
    expect(region.match(/<a [^>]*data-scramble-host/g)).toHaveLength(3);
  });

  it('lists blog posts that link to the work in a related-blog region', async () => {
    const html = await (await render('a.b')).text();
    const region = html.match(/<section [^>]*data-link-location="related-blog"[\s\S]*?<\/section>/)?.[0] ?? '';
    expect(region).toContain('関連する記事');
    expect(region).toContain('href="/blog/a.b"');
    expect(region).toContain('Making of Dotted');
  });

  it('omits the related-blog region when no post points at the work', async () => {
    const html = await (await render('work-2')).text();
    expect(html).not.toContain('data-link-location="related-blog"');
  });

  it('answers 404 with the not-found page for an unknown slug', async () => {
    const res = await render('x');
    expect(res.status).toBe(404);
    expect(await res.text()).toContain('お探しのページは存在しないか');
  });

  it('sends the markdown twin as a Link alternate, plus llms.txt and the sitemap', async () => {
    const response = await render('a.b');
    expect(response.headers.get('link')).toBe(
      '</works/a.b.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"; type="text/plain", </sitemap.xml>; rel="sitemap"; type="application/xml", </.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/ai-catalog+json", </.well-known/ard.json>; rel="ard"; type="application/ai-catalog+json", </.well-known/api-catalog>; rel="api-catalog"; type="application/linkset+json"',
    );
  });

  it('describes the page as CreativeWork JSON-LD', async () => {
    const [node] = jsonLDOf(await (await render('a.b')).text());
    expect(node).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: 'Dotted Work',
      dateCreated: '2026-05-10',
      description: 'a dotted work',
      inLanguage: 'ja',
      url: 'http://localhost:8788/works/a.b',
      image: 'http://localhost:8788/works/a.b/opengraph-image-apsyht',
      author: { '@type': 'Person', '@id': 'http://localhost:8788/#person', name: 'napochaan', url: 'http://localhost:8788' },
      publisher: { '@id': 'http://localhost:8788/#person' },
      isPartOf: { '@id': 'http://localhost:8788/#website' },
    });
  });

  it('emits no VideoObject for a body without uploaded videos', async () => {
    const nodes = jsonLDOf(await (await render('a.b')).text());
    expect(nodes.filter((node) => (node as { '@type'?: string })['@type'] === 'VideoObject')).toEqual([]);
  });

  it('emits one VideoObject per distinct uploaded video, thumbnailed by the og image', async () => {
    const nodes = jsonLDOf(await (await render('with-video')).text());
    const videos = nodes.filter((node) => (node as { '@type'?: string })['@type'] === 'VideoObject');
    expect(videos).toHaveLength(2);
    expect(videos).toMatchObject(
      expectedVideoNodes({ image: 'http://localhost:8788/works/with-video/opengraph-image-apsyht', title: 'Dotted Work — napochaan', description: 'a dotted work', date: '2026-05-10' }),
    );
    expect(videos[0]).toMatchObject({
      '@context': 'https://schema.org',
      inLanguage: 'ja',
      publisher: { '@id': 'http://localhost:8788/#person' },
      isPartOf: { '@id': 'http://localhost:8788/#website' },
    });
  });
});
