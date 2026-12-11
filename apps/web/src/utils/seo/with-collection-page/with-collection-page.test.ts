import { describe, expect, it } from 'vitest';

import { withCollectionPage } from './index';

describe('withCollectionPage', () => {
  it('adds the collectionPage descriptor, keeping the rest of the metadata', () => {
    const metadata = withCollectionPage({ title: 'works', description: 'd' }, 'works', [{ name: 'A', path: '/works/a' }]);
    expect(metadata).toMatchObject({ title: 'works', description: 'd', structuredData: { type: 'collectionPage', name: 'works', items: [{ name: 'A', path: '/works/a' }] } });
  });

  it('omits items when none are given', () => {
    expect(withCollectionPage({ title: 'log' }, 'log').structuredData).toEqual({ type: 'collectionPage', name: 'log' });
  });
});
