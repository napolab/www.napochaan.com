import { purgeOnChange } from './hooks/revalidate';

import type { CollectionConfig } from 'payload';

// Media is referenced by news SEO images, works thumbnails, gallery images, and
// blog thumbnails/bodies, so any change purges the whole web cache.

export const Media: CollectionConfig = {
  slug: 'media',
  labels: { singular: 'media', plural: 'media' },
  admin: {
    group: 'システム',
  },
  upload: {
    // 動画は本文の upload node から native player で再生する。ブラウザが共通に再生できる 2 形式だけ受ける。
    mimeTypes: ['image/*', 'application/pdf', 'video/mp4', 'video/webm'],
  },
  access: {
    read: () => true,
    create: ({ req: { user } }) => user !== null,
    update: ({ req: { user } }) => user !== null,
    delete: ({ req: { user } }) => user !== null,
  },
  hooks: {
    afterChange: [purgeOnChange],
    afterDelete: [purgeOnChange],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      required: true,
    },
  ],
};
