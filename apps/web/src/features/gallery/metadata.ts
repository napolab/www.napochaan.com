import { resolveSectionMetadata } from '@utils/seo/resolve-section-metadata';

import { withCollectionPage } from '@utils/seo/with-collection-page';

import type { MetadataInput } from '@components/seo/build-metadata';

export const galleryMetadata: MetadataInput = withCollectionPage(
  resolveSectionMetadata({
    docTitle: 'gallery',
    description: 'ギャラリー — フライヤー・VRChat・写真など、2024-2026 の画像をまとめたアーカイブ。',
    path: '/gallery',
    feed: { url: '/gallery/rss.xml', title: 'napochaan — gallery' },
    breadcrumb: true,
  }),
  'gallery',
);
