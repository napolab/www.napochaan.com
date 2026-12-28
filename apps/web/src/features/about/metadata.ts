import { resolveSectionMetadata } from '@utils/seo/resolve-section-metadata';

import type { Profile } from './profile';
import type { MetadataInput } from '@components/seo/build-metadata';

const FALLBACK_TAGLINE = 'napochaan';
// Verbatim <title>: the section suffix would put the site name last, so spell it out.
const ABOUT_TITLE = 'about — napochaan のプロフィール(DJ・VJ・Web 開発)';
const ACTIVITIES = 'DJ・VJ・グラフィック・Web/アプリ開発・VRChat 向け制作などの活動内容、スキル、連絡先';

// tagline (CMS) leads, then what the page actually holds; kept at ~80–120 chars.
export const buildAboutDescription = (tagline: string | undefined): string => {
  const lead = tagline === undefined || tagline.trim() === '' ? FALLBACK_TAGLINE : tagline.trim();

  return `${lead} napochaan のプロフィール。${ACTIVITIES}をまとめています。`;
};

// Port of the Next about `generateMetadata`.
export const resolveAboutMetadata = (profile: Profile | undefined): MetadataInput => ({
  ...resolveSectionMetadata({
    docTitle: 'about',
    absoluteTitle: ABOUT_TITLE,
    description: buildAboutDescription(profile?.tagline),
    path: '/about',
    markdown: '/about.md',
    breadcrumb: true,
  }),
  structuredData: { type: 'profilePage', name: ABOUT_TITLE },
});
