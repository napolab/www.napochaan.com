import * as migration_20260608_220625_initial from './20260608_220625_initial';
import * as migration_20260609_035457 from './20260609_035457';
import * as migration_20260609_125502_works_no_drop_sort_news_orderable from './20260609_125502_works_no_drop_sort_news_orderable';
import * as migration_20260609_140033_works_drop_sort from './20260609_140033_works_drop_sort';
import * as migration_20260611_024735_add_news_pinned from './20260611_024735_add_news_pinned';
import * as migration_20260611_024807_drop_news_order from './20260611_024807_drop_news_order';
import * as migration_20260612_205858_blog_thumbnail from './20260612_205858_blog_thumbnail';
import * as migration_20260613_200316_add_slug from './20260613_200316_add_slug';
import * as migration_20260720_121330_legal_documents from './20260720_121330_legal_documents';
import * as migration_20260720_155000_legal_documents_autosave from './20260720_155000_legal_documents_autosave';
import * as migration_20260926_170706_remove_legal_documents from './20260926_170706_remove_legal_documents';
import * as migration_20261021_121309_payload_3_91 from './20261021_121309_payload_3_91';
import * as migration_20261211_151118_add_home_global from './20261211_151118_add_home_global';

export const migrations = [
  {
    up: migration_20260608_220625_initial.up,
    down: migration_20260608_220625_initial.down,
    name: '20260608_220625_initial',
  },
  {
    up: migration_20260609_035457.up,
    down: migration_20260609_035457.down,
    name: '20260609_035457',
  },
  {
    up: migration_20260609_125502_works_no_drop_sort_news_orderable.up,
    down: migration_20260609_125502_works_no_drop_sort_news_orderable.down,
    name: '20260609_125502_works_no_drop_sort_news_orderable',
  },
  {
    up: migration_20260609_140033_works_drop_sort.up,
    down: migration_20260609_140033_works_drop_sort.down,
    name: '20260609_140033_works_drop_sort',
  },
  {
    up: migration_20260611_024735_add_news_pinned.up,
    down: migration_20260611_024735_add_news_pinned.down,
    name: '20260611_024735_add_news_pinned',
  },
  {
    up: migration_20260611_024807_drop_news_order.up,
    down: migration_20260611_024807_drop_news_order.down,
    name: '20260611_024807_drop_news_order',
  },
  {
    up: migration_20260612_205858_blog_thumbnail.up,
    down: migration_20260612_205858_blog_thumbnail.down,
    name: '20260612_205858_blog_thumbnail',
  },
  {
    up: migration_20260613_200316_add_slug.up,
    down: migration_20260613_200316_add_slug.down,
    name: '20260613_200316_add_slug',
  },
  {
    up: migration_20260720_121330_legal_documents.up,
    down: migration_20260720_121330_legal_documents.down,
    name: '20260720_121330_legal_documents',
  },
  {
    up: migration_20260720_155000_legal_documents_autosave.up,
    down: migration_20260720_155000_legal_documents_autosave.down,
    name: '20260720_155000_legal_documents_autosave',
  },
  {
    up: migration_20260926_170706_remove_legal_documents.up,
    down: migration_20260926_170706_remove_legal_documents.down,
    name: '20260926_170706_remove_legal_documents',
  },
  {
    up: migration_20261021_121309_payload_3_91.up,
    down: migration_20261021_121309_payload_3_91.down,
    name: '20261021_121309_payload_3_91',
  },
  {
    up: migration_20261211_151118_add_home_global.up,
    down: migration_20261211_151118_add_home_global.down,
    name: '20261211_151118_add_home_global'
  },
];
