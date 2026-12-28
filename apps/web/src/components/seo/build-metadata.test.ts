import { describe, expect, it } from 'vitest';

import { resolveDetailMetadata } from '@utils/seo/resolve-detail-metadata';
import { resolveSectionMetadata } from '@utils/seo/resolve-section-metadata';

import { buildMetadata } from './build-metadata';

const PROD = 'https://www.napochaan.com';
const APEX = 'https://napochaan.com';
const DEFAULT_IMAGE = (origin: string) => ({ url: `${origin}/og-default.png`, type: 'image/png', width: 1280, height: 630 });
const STG = 'https://stg.napochaan.com';

describe('buildMetadata — root defaults (port of the (site) layout generateMetadata)', () => {
  const resolved = buildMetadata({}, PROD);

  it('uses the site name as the default title and the site description', () => {
    expect(resolved.title).toBe('napochaan');
    expect(resolved.description).toBe('napochaan の個人サイト。');
  });

  it('defaults canonical to the bare origin (Next resolveAbsoluteUrl drops the root slash)', () => {
    expect(resolved.canonical).toBe('https://www.napochaan.com');
  });

  it('emits the root Open Graph / Twitter card with the default OG image', () => {
    expect(resolved.openGraph).toEqual({
      type: 'website',
      siteName: 'napochaan',
      title: 'napochaan',
      description: 'napochaan の個人サイト。',
      url: 'https://www.napochaan.com',
      locale: 'ja_JP',
      images: [DEFAULT_IMAGE(PROD)],
    });
    expect(resolved.twitter).toEqual({
      card: 'summary_large_image',
      title: 'napochaan',
      description: 'napochaan の個人サイト。',
      images: [DEFAULT_IMAGE(PROD)],
    });
  });

  it('declares the file-convention icons', () => {
    expect(resolved.icons).toEqual([
      { rel: 'icon', href: '/icon.png', type: 'image/png', sizes: '512x512' },
      { rel: 'apple-touch-icon', href: '/apple-icon.png', type: 'image/png', sizes: '180x180' },
    ]);
  });
});

describe('buildMetadata — robots', () => {
  it('omits robots on a production host', () => {
    expect(buildMetadata({}, PROD).robots).toBeUndefined();
    expect(buildMetadata({}, 'https://napochaan.com').robots).toBeUndefined();
  });

  it('de-indexes every non-production origin', () => {
    expect(buildMetadata({}, STG).robots).toBe('noindex, nofollow');
    expect(buildMetadata({}, 'http://localhost:8788').robots).toBe('noindex, nofollow');
  });

  it('marks a page noindex on production when asked (404 / 500)', () => {
    expect(buildMetadata({ noindex: true }, PROD).robots).toBe('noindex');
    expect(buildMetadata({ noindex: true }, STG).robots).toBe('noindex, nofollow');
  });
});

describe('buildMetadata — title template', () => {
  it('applies `%s — napochaan` to a page title', () => {
    expect(buildMetadata({ title: 'about' }, PROD).title).toBe('about — napochaan');
  });

  it('bypasses the template for an absolute title', () => {
    expect(buildMetadata({ title: { absolute: 'Custom SEO title' } }, PROD).title).toBe('Custom SEO title');
  });

  it('does not template the inherited root og:title (Next only templates `title`)', () => {
    expect(buildMetadata({ title: 'colophon' }, PROD).openGraph.title).toBe('napochaan');
  });
});

describe('buildMetadata — page metadata (resolveSectionMetadata / resolveDetailMetadata output)', () => {
  it('resolves canonical, og:url and alternates against the origin', () => {
    const page = resolveSectionMetadata({
      docTitle: 'blog',
      description: 'blog desc',
      path: '/blog',
      feed: { url: '/blog/rss.xml', title: 'napochaan — blog' },
      markdown: '/blog.md',
    });
    const resolved = buildMetadata(page, STG);

    expect(resolved.title).toBe('blog — napochaan');
    expect(resolved.description).toBe('blog desc');
    expect(resolved.canonical).toBe('https://stg.napochaan.com/blog');
    expect(resolved.openGraph.url).toBe('https://stg.napochaan.com/blog');
    expect(resolved.openGraph.title).toBe('blog — napochaan');
    expect(resolved.openGraph.images).toEqual([{ url: 'https://stg.napochaan.com/og-default.png' }]);
    expect(resolved.twitter.images).toEqual([{ url: 'https://stg.napochaan.com/og-default.png' }]);
    expect(resolved.alternates).toEqual([
      { type: 'application/rss+xml', href: 'https://stg.napochaan.com/blog/rss.xml', title: 'napochaan — blog' },
      { type: 'text/markdown', href: 'https://stg.napochaan.com/blog.md', title: 'blog' },
    ]);
  });

  it('replaces the root openGraph wholesale and emits no image when the page sets none', () => {
    const page = resolveDetailMetadata({
      docTitle: 'Post',
      path: '/blog/post',
      descriptionCandidates: ['excerpt'],
      genericDescription: 'blog',
      defaultImage: '/og-default.png',
      markdown: '/blog/post.md',
    });
    const resolved = buildMetadata(page, PROD);

    expect(resolved.title).toBe('Post — napochaan');
    expect(resolved.openGraph.url).toBe('https://www.napochaan.com/blog/post');
    expect(resolved.openGraph.title).toBe('Post — napochaan');
    expect(resolved.openGraph.description).toBe('excerpt');
    expect(resolved.openGraph.images).toEqual([]);
    expect(resolved.twitter.images).toEqual([]);
  });

  it('matches the live Next home head: openGraph/twitter without images → no og:image, no twitter:image', () => {
    const home = {
      description: 'home desc',
      alternates: { canonical: '/' },
      openGraph: { type: 'website', siteName: 'napochaan', locale: 'ja_JP', url: '/', title: 'napochaan', description: 'home desc' },
      twitter: { card: 'summary_large_image', title: 'napochaan', description: 'home desc' },
    } satisfies Parameters<typeof buildMetadata>[0];
    const resolved = buildMetadata(home, APEX);

    expect(resolved.canonical).toBe('https://napochaan.com');
    expect(resolved.openGraph.url).toBe('https://napochaan.com');
    expect(resolved.openGraph.images).toEqual([]);
    expect(resolved.twitter.images).toEqual([]);
  });

  // Next merged a page's `alternates` over the root's as a whole object, so a page that
  // sets only `alternates.types` (live /gallery) dropped the root canonical entirely.
  it('emits no canonical when the page sets alternates without a canonical', () => {
    const resolved = buildMetadata({ alternates: { types: { 'application/rss+xml': [{ url: '/gallery/rss.xml', title: 'napochaan — gallery' }] } } }, APEX);
    expect(resolved.canonical).toBeUndefined();
    expect(resolved.alternates).toEqual([{ type: 'application/rss+xml', href: 'https://napochaan.com/gallery/rss.xml', title: 'napochaan — gallery' }]);
  });

  it('keeps non-root paths as-is (no slash added or dropped)', () => {
    expect(buildMetadata({ alternates: { canonical: '/blog' } }, APEX).canonical).toBe('https://napochaan.com/blog');
    expect(buildMetadata({ alternates: { canonical: '/blog/' } }, APEX).canonical).toBe('https://napochaan.com/blog/');
  });

  it('matches the live Next colophon head: root card with og:image and twitter:image type / size', () => {
    const resolved = buildMetadata({ title: 'colophon', alternates: { canonical: '/colophon' } }, APEX);

    expect(resolved.openGraph.images).toEqual([DEFAULT_IMAGE(APEX)]);
    expect(resolved.twitter.images).toEqual([DEFAULT_IMAGE(APEX)]);
  });

  it('uses a per-page OG image route when one is given (detail opengraph-image)', () => {
    const page = resolveDetailMetadata({ docTitle: 'Post', path: '/blog/post', genericDescription: 'blog', defaultImage: '/og-default.png' });
    const og = page.openGraph;
    if (og === undefined) throw new Error('expected openGraph');
    const resolved = buildMetadata({ ...page, openGraph: { ...og, images: [{ url: '/blog/post/opengraph-image' }] } }, PROD);

    expect(resolved.openGraph.images).toEqual([{ url: 'https://www.napochaan.com/blog/post/opengraph-image' }]);
    // A page-level OG image route also feeds twitter:image when the page's twitter card has none.
    expect(resolved.twitter.images).toEqual([{ url: 'https://www.napochaan.com/blog/post/opengraph-image' }]);
  });

  it('keeps absolute URLs untouched', () => {
    const resolved = buildMetadata({ alternates: { canonical: 'https://example.com/x' } }, PROD);

    expect(resolved.canonical).toBe('https://example.com/x');
  });

  it('inherits root openGraph when the page only sets title / description (colophon)', () => {
    const resolved = buildMetadata({ title: 'colophon', description: 'how it is made', alternates: { canonical: '/colophon' } }, PROD);

    expect(resolved.description).toBe('how it is made');
    expect(resolved.canonical).toBe('https://www.napochaan.com/colophon');
    expect(resolved.openGraph.description).toBe('napochaan の個人サイト。');
  });
});

describe('buildMetadata — structured data (JSON-LD)', () => {
  it('emits none unless the page asks for it', () => {
    expect(buildMetadata({}, PROD).jsonLD).toBeUndefined();
  });

  it('resolves a detail descriptor against the resolved canonical, description and OG image', () => {
    const page = resolveDetailMetadata({ docTitle: 'Post', path: '/blog/post', genericDescription: 'blog', defaultImage: '/og-default.png', descriptionCandidates: ['excerpt'] });
    const og = page.openGraph;
    if (og === undefined) throw new Error('expected openGraph');
    const resolved = buildMetadata(
      { ...page, openGraph: { ...og, images: [{ url: '/blog/post/opengraph-image' }] }, structuredData: { type: 'blogPosting', headline: 'Post', datePublished: '2026-01-02' } },
      PROD,
    );

    expect(resolved.jsonLD).toMatchObject({
      '@type': 'BlogPosting',
      headline: 'Post',
      description: 'excerpt',
      url: 'https://www.napochaan.com/blog/post',
      image: 'https://www.napochaan.com/blog/post/opengraph-image',
      author: { '@type': 'Person', name: 'napochaan', url: 'https://www.napochaan.com' },
    });
  });

  it('resolves the home descriptor against the bare origin', () => {
    const resolved = buildMetadata({ description: 'home', alternates: { canonical: '/' }, structuredData: { type: 'home' } }, PROD);

    expect(resolved.jsonLD).toMatchObject({ '@graph': [{ '@type': 'WebSite', url: 'https://www.napochaan.com', description: 'home' }, { '@type': 'Person' }] });
  });
});

describe('buildMetadata — detail page SEO', () => {
  const detail = () =>
    buildMetadata(
      resolveDetailMetadata({
        docTitle: 'post',
        path: '/blog/a',
        descriptionCandidates: ['line one\n\nline   two'],
        section: { name: 'blog', path: '/blog' },
        publishedTime: '2026-01-02',
        modifiedTime: '2026-02-03T00:00:00.000Z',
        genericDescription: '記事',
        defaultImage: '/og-default.png',
      }),
      PROD,
    );

  it('emits og:type article with published / modified times', () => {
    expect(detail().openGraph).toMatchObject({ type: 'article', publishedTime: '2026-01-02', modifiedTime: '2026-02-03T00:00:00.000Z' });
  });

  it('collapses newlines and runs of spaces in every description', () => {
    const resolved = detail();
    expect(resolved.description).toBe('line one line two');
    expect(resolved.openGraph.description).toBe('line one line two');
    expect(resolved.twitter.description).toBe('line one line two');
  });

  it('builds a BreadcrumbList home > section > page with absolute URLs', () => {
    expect(detail().breadcrumbLD).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'home', item: PROD },
        { '@type': 'ListItem', position: 2, name: 'blog', item: `${PROD}/blog` },
        { '@type': 'ListItem', position: 3, name: 'post', item: `${PROD}/blog/a` },
      ],
    });
  });

  it('emits no canonical for noindex pages (404 / 500)', () => {
    expect(buildMetadata({ noindex: true }, PROD).canonical).toBeUndefined();
  });
});

describe('buildMetadata — VideoObject JSON-LD', () => {
  const base = {
    title: 'Page',
    description: 'page desc',
    openGraph: { type: 'article' as const, siteName: 'napochaan', locale: 'ja_JP', url: '/works/x', title: 'Page — napochaan', publishedTime: '2026-05-10' },
    alternates: { canonical: '/works/x' },
  };

  it('emits none when the page has no videos', () => {
    expect(buildMetadata(base, PROD).videoLDs).toEqual([]);
    expect(buildMetadata({ ...base, videos: [] }, PROD).videoLDs).toEqual([]);
  });

  it('defaults name / description / uploadDate to the page and thumbnails with the default og image', () => {
    const [node] = buildMetadata({ ...base, videos: [{ url: '/api/media/file/a.mp4' }] }, PROD).videoLDs;
    expect(node).toMatchObject({
      '@type': 'VideoObject',
      name: 'Page — napochaan',
      description: 'page desc',
      uploadDate: '2026-05-10T00:00:00+09:00',
      contentUrl: `${PROD}/api/media/file/a.mp4`,
      thumbnailUrl: `${PROD}/og-default.png`,
    });
  });

  it('uses the page og image as thumbnail and the video own fields when given', () => {
    const [node] = buildMetadata(
      {
        ...base,
        openGraph: { ...base.openGraph, images: [{ url: '/works/x/opengraph-image-abc' }] },
        videos: [{ url: '/a.mp4', name: 'n', description: 'd', uploadDate: '2026-01-02T03:04:05.000Z' }],
      },
      PROD,
    ).videoLDs;
    expect(node).toMatchObject({ name: 'n', description: 'd', uploadDate: '2026-01-02T03:04:05.000Z', thumbnailUrl: `${PROD}/works/x/opengraph-image-abc` });
  });

  it('skips a video when no upload date can be resolved', () => {
    const { publishedTime: _omit, ...og } = base.openGraph;
    expect(buildMetadata({ ...base, openGraph: og, videos: [{ url: '/a.mp4' }] }, PROD).videoLDs).toEqual([]);
  });
});
