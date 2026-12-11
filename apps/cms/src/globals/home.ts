import { purgeOnChange } from '../collections/hooks/revalidate';
import { HOME_DEFAULTS } from './home-defaults';

import type { GlobalConfig } from 'payload';

// Singleton copy for the top page (/): the Hero and the `$ whoami` block. Any change purges the web cache.
export const Home = {
  slug: 'home',
  label: 'home',
  admin: {
    group: 'サイト設定',
  },
  access: {
    read: () => true,
    update: ({ req: { user } }) => user !== null,
  },
  versions: { drafts: { autosave: { interval: 375 } } },
  hooks: {
    afterChange: [purgeOnChange],
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Hero',
          fields: [
            { name: 'kicker', label: 'キッカー', type: 'text', defaultValue: HOME_DEFAULTS.kicker },
            { name: 'name', label: '名前(ワードマーク)', type: 'text', defaultValue: HOME_DEFAULTS.name },
            { name: 'lead', label: 'リード', type: 'textarea', defaultValue: HOME_DEFAULTS.lead },
            { name: 'sub', label: 'サブ', type: 'textarea', defaultValue: HOME_DEFAULTS.sub },
          ],
        },
        {
          label: '$ whoami',
          fields: [
            {
              name: 'skills',
              label: 'skills',
              type: 'array',
              labels: { singular: 'スキル', plural: 'スキル' },
              defaultValue: HOME_DEFAULTS.skills.map((value) => ({ value })),
              fields: [{ name: 'value', label: '名称', type: 'text', required: true }],
            },
            { name: 'now', label: 'now', type: 'text', defaultValue: HOME_DEFAULTS.now },
            { name: 'likes', label: 'likes', type: 'text', defaultValue: HOME_DEFAULTS.likes },
            { name: 'wants', label: 'wants', type: 'text', defaultValue: HOME_DEFAULTS.wants },
            { name: 'statement', label: 'statement', type: 'textarea', defaultValue: HOME_DEFAULTS.statement },
          ],
        },
      ],
    },
  ],
} satisfies GlobalConfig;
