import { describe, expect, it } from 'vitest';

import { galleryMetadata } from './metadata';

describe('galleryMetadata', () => {
  it('has title, description, canonical, og and the rss alternate', () => {
    expect(galleryMetadata.title).toBe('gallery');
    expect(galleryMetadata.description).not.toBe('napochaan の個人サイト。');
    expect(galleryMetadata.alternates?.canonical).toBe('/gallery');
    expect(galleryMetadata.alternates?.types?.['application/rss+xml']).toEqual([{ url: '/gallery/rss.xml', title: 'napochaan — gallery' }]);
    expect(galleryMetadata.openGraph?.title).toBe('gallery — napochaan');
    expect(galleryMetadata.breadcrumb?.map((b) => b.path)).toEqual(['/', '/gallery']);
  });
});
