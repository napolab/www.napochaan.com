import type { MetadataInput } from '@components/seo/build-metadata';

const homeTitle = 'napochaan — DJ・VJ・グラフィック・デジタル制作';
const homeDescription = 'DJ・VJ・グラフィック・デジタル制作を行う napochaan の個人サイト。出演・リリース・制作実績(works)、お知らせ、ブログ、活動ログ、ギャラリーをまとめています。';

// Port of the Next home `generateMetadata`. The OG/Twitter cards are spelled out in
// full (not just title/description) so the page's metadata doesn't replace the
// root's card with a partial object: a `twitter` without `card` falls back to the
// small `summary` card, and an `openGraph` without `type`/`siteName`/`locale` drops
// those. The title is `absolute` so the root `%s — napochaan` template doesn't
// repeat the site name.
export const homeMetadata: MetadataInput = {
  title: { absolute: homeTitle },
  description: homeDescription,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    siteName: 'napochaan',
    locale: 'ja_JP',
    url: '/',
    title: homeTitle,
    description: homeDescription,
    images: [{ url: '/og-default.png', type: 'image/png', width: 1280, height: 630 }],
  },
  twitter: {
    card: 'summary_large_image',
    title: homeTitle,
    description: homeDescription,
    images: ['/og-default.png'],
  },
  structuredData: { type: 'home' },
};
