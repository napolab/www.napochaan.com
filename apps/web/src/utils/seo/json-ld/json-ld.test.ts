import { describe, expect, it } from 'vitest';

import { homeCopyDefaults } from '../../../features/home/home-copy-defaults';

import { buildJSONLD, buildVideoObjectJSONLD, serializeJSONLD } from './index';

const ORIGIN = 'https://www.napochaan.com';

const page = {
  origin: ORIGIN,
  url: `${ORIGIN}/blog/a.b`,
  description: 'post description',
  image: `${ORIGIN}/blog/a.b/opengraph-image-fx5gi7`,
};

describe('buildJSONLD — home', () => {
  const graph = buildJSONLD({ type: 'home' }, { origin: ORIGIN, url: ORIGIN, description: 'site description', image: undefined });

  it('emits a WebSite and a Person node linked by @id', () => {
    expect(graph['@context']).toBe('https://schema.org');
    expect(graph).toMatchObject({
      '@graph': [
        { '@type': 'WebSite', '@id': `${ORIGIN}/#website`, url: ORIGIN, name: 'napochaan', description: 'site description', inLanguage: 'ja', publisher: { '@id': `${ORIGIN}/#person` } },
        { '@type': 'Person', '@id': `${ORIGIN}/#person`, name: 'napochaan', url: ORIGIN, image: `${ORIGIN}/icon.png` },
      ],
    });
  });

  it('describes the Person (is-agentic flags a Person without description)', () => {
    const person = '@graph' in graph ? graph['@graph'][1] : undefined;
    expect(person).toMatchObject({ description: `${homeCopyDefaults.now}。${homeCopyDefaults.likes}` });
  });

  it('lists the owner profiles as sameAs, independent of the /contact direct list', () => {
    const person = '@graph' in graph ? graph['@graph'][1] : undefined;
    expect(person).toMatchObject({
      sameAs: ['https://x.com/naporin24690', 'https://github.com/naporin0624', 'https://zenn.dev/naporin24690', 'https://booth2booth.com', 'https://projectprisma.club', 'https://www.studiognu.org'],
    });
    expect(JSON.stringify(graph)).not.toContain('mailto:');
  });

  it('lists the alternate spellings of the owner name', () => {
    const person = '@graph' in graph ? graph['@graph'][1] : undefined;
    expect(person).toMatchObject({ alternateName: ['naporitan', 'naporin'] });
  });
});

describe('buildJSONLD — profilePage', () => {
  const ld = buildJSONLD({ type: 'profilePage', name: 'about' }, { origin: ORIGIN, url: `${ORIGIN}/about`, description: 'about desc', image: undefined });

  it('is a ProfilePage of the WebSite whose mainEntity is the shared #person', () => {
    expect(ld).toMatchObject({
      '@type': 'ProfilePage',
      name: 'about',
      url: `${ORIGIN}/about`,
      isPartOf: { '@id': `${ORIGIN}/#website` },
      mainEntity: {
        '@type': 'Person',
        '@id': `${ORIGIN}/#person`,
        alternateName: ['naporitan', 'naporin'],
        sameAs: expect.arrayContaining(['https://projectprisma.club', 'https://www.studiognu.org']),
      },
    });
  });
});

describe('buildJSONLD — home knowsAbout', () => {
  it('keeps the skills and adds the extra topics once', () => {
    const graph = buildJSONLD({ type: 'home' }, { origin: ORIGIN, url: ORIGIN, description: 'd', image: undefined });
    const person = '@graph' in graph ? graph['@graph'][1] : undefined;
    const knowsAbout = person?.knowsAbout;
    expect(knowsAbout).toEqual(expect.arrayContaining([...homeCopyDefaults.skills, 'DJ', 'VJ', 'グラフィックデザイン', 'VRChat', 'Web 開発', 'Electron', 'Astro']));
    expect(new Set(knowsAbout).size).toBe(knowsAbout?.length);
  });
});

describe('buildJSONLD — collectionPage', () => {
  const collection = { ...page, url: `${ORIGIN}/works` };

  it('emits a CollectionPage that is part of the WebSite, with an ItemList', () => {
    expect(
      buildJSONLD(
        {
          type: 'collectionPage',
          name: 'works',
          items: [
            { name: 'A', path: '/works/a' },
            { name: 'B', path: '/works/b' },
          ],
        },
        collection,
      ),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'works',
      description: 'post description',
      url: `${ORIGIN}/works`,
      inLanguage: 'ja',
      isPartOf: { '@id': `${ORIGIN}/#website` },
      mainEntity: {
        '@type': 'ItemList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, url: `${ORIGIN}/works/a`, name: 'A' },
          { '@type': 'ListItem', position: 2, url: `${ORIGIN}/works/b`, name: 'B' },
        ],
      },
    });
  });

  it('omits mainEntity without items and caps the list at 50', () => {
    expect(buildJSONLD({ type: 'collectionPage', name: 'log' }, collection)).not.toHaveProperty('mainEntity');
    const items = Array.from({ length: 60 }, (_, i) => ({ name: `w${i}`, path: `/works/w${i}` }));
    const node = buildJSONLD({ type: 'collectionPage', name: 'works', items }, collection);
    expect('@type' in node && node['@type'] === 'CollectionPage' && node.mainEntity?.itemListElement).toHaveLength(50);
  });
});

describe('buildJSONLD — blogPosting', () => {
  it('emits a BlogPosting whose author / publisher reference the site Person and isPartOf the WebSite', () => {
    expect(buildJSONLD({ type: 'blogPosting', headline: 'Post', datePublished: '2026-01-02' }, page)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: 'Post',
      description: 'post description',
      datePublished: '2026-01-02',
      inLanguage: 'ja',
      url: page.url,
      mainEntityOfPage: page.url,
      image: page.image,
      author: { '@type': 'Person', '@id': `${ORIGIN}/#person`, name: 'napochaan', url: ORIGIN },
      publisher: { '@id': `${ORIGIN}/#person` },
      isPartOf: { '@id': `${ORIGIN}/#website` },
    });
  });

  it('omits image when the page has none', () => {
    expect(buildJSONLD({ type: 'blogPosting', headline: 'Post', datePublished: '2026-01-02' }, { ...page, image: undefined })).not.toHaveProperty('image');
  });
});

describe('buildJSONLD — creativeWork', () => {
  it('emits a CreativeWork, with dateCreated only when known', () => {
    expect(buildJSONLD({ type: 'creativeWork', name: 'Work', dateCreated: '2024-03-15' }, page)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: 'Work',
      description: 'post description',
      dateCreated: '2024-03-15',
      inLanguage: 'ja',
      url: page.url,
      mainEntityOfPage: page.url,
      image: page.image,
      author: { '@type': 'Person', '@id': `${ORIGIN}/#person`, name: 'napochaan', url: ORIGIN },
      publisher: { '@id': `${ORIGIN}/#person` },
      isPartOf: { '@id': `${ORIGIN}/#website` },
    });
    expect(buildJSONLD({ type: 'creativeWork', name: 'Work' }, page)).not.toHaveProperty('dateCreated');
  });
});

describe('buildJSONLD — dateModified / mainEntityOfPage', () => {
  it('adds dateModified when known, and mainEntityOfPage to CreativeWork', () => {
    expect(buildJSONLD({ type: 'blogPosting', headline: 'P', datePublished: '2026-01-02', dateModified: '2026-02-03' }, page)).toMatchObject({ dateModified: '2026-02-03' });
    expect(buildJSONLD({ type: 'creativeWork', name: 'W', dateModified: '2026-02-03' }, page)).toMatchObject({ dateModified: '2026-02-03', mainEntityOfPage: page.url });
  });
});

describe('serializeJSONLD', () => {
  it('escapes < so a CMS title cannot close the <script>, and still round-trips', () => {
    const value = buildJSONLD({ type: 'blogPosting', headline: '</script><script>alert(1)</script>', datePublished: '2026-01-02' }, page);
    const serialized = serializeJSONLD(value);
    expect(serialized).not.toContain('<');
    expect(serialized).toContain('\\u003c/script>');
    expect(JSON.parse(serialized)).toEqual(value);
  });
});

describe('buildVideoObjectJSONLD', () => {
  const video = { url: '/api/media/file/a.mp4', name: 'clip', description: 'a clip', uploadDate: '2026-03-04' };

  it('emits every field Google requires, absolutised and linked to the site entities', () => {
    expect(buildVideoObjectJSONLD(video, page)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'VideoObject',
      name: 'clip',
      description: 'a clip',
      thumbnailUrl: page.image,
      uploadDate: '2026-03-04T00:00:00+09:00',
      contentUrl: `${ORIGIN}/api/media/file/a.mp4`,
      inLanguage: 'ja',
      publisher: { '@id': `${ORIGIN}/#person` },
      isPartOf: { '@id': `${ORIGIN}/#website` },
    });
  });

  it('keeps a full ISO timestamp and an absolute contentUrl as they are', () => {
    const node = buildVideoObjectJSONLD({ ...video, url: 'https://cdn.example/a.mp4', uploadDate: '2026-03-04T05:06:07.000Z' }, page);
    expect(node).toMatchObject({ uploadDate: '2026-03-04T05:06:07.000Z', contentUrl: 'https://cdn.example/a.mp4' });
  });

  it('falls back to /og-default.png when the page has no image', () => {
    expect(buildVideoObjectJSONLD(video, { ...page, image: undefined })).toMatchObject({ thumbnailUrl: `${ORIGIN}/og-default.png` });
  });
});
