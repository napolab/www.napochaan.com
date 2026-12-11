import { resolveSectionMetadata } from '@utils/seo/resolve-section-metadata';
import { withCollectionPage } from '@utils/seo/with-collection-page';

import type { Metadata } from '@utils/seo/metadata';

// Port of the /log page `generateMetadata`.
export const logMetadata: Metadata = withCollectionPage(
  resolveSectionMetadata({
    docTitle: 'log',
    description: 'napochaan の活動年表。DJ・VJ の出演、リリース、制作物の公開などの活動を時系列で記録しています。',
    path: '/log',
    feed: { url: '/log/rss.xml', title: 'napochaan — log' },
    markdown: '/log.md',
    breadcrumb: true,
  }),
  'log',
);
