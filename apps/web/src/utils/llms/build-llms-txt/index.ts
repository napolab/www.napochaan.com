import { buildContactSection } from '../build-contact-section';
import { resolveNewsURL } from '../../../features/news/lib/resolve-news-url';
import { privacy } from '../../../features/privacy/content';

import type { Profile } from '../../../features/about/profile';
import type { Post } from '../../../features/blog/post';
import type { NewsItem } from '../../../features/news/news-item';
import type { WorkRow } from '../../../features/works/work-row';

type BuildLLMsTxtArgs = {
  baseUrl: string;
  news: readonly NewsItem[];
  blog: readonly Post[];
  works: readonly WorkRow[];
  profile?: Profile;
};

const IDENTITY = 'DJ・VJ・グラフィック・Web 開発を行う napochaan（naporitan）の個人サイト。';
const FALLBACK_SUMMARY = `${IDENTITY}制作・出演・公開のアーカイブ。`;
const LATEST_LIMIT = 10;
const WORKS_LIMIT = 20;

const summaryFor = (profile?: Profile): string => {
  if (profile === undefined) return FALLBACK_SUMMARY;
  if (profile.tagline === '') return FALLBACK_SUMMARY;

  return `${profile.tagline} ${IDENTITY}`;
};

// Works notes are one line: `type · year`, plus the description with line breaks folded to spaces.
const workNote = (work: WorkRow): string => {
  const head = `${work.type} · ${work.year}`;
  const description = (work.description ?? '').replace(/\s+/g, ' ').trim();
  if (description === '') return head;

  return `${head} — ${description}`;
};

// One markdown bullet: `- [title](url): note` — the note is omitted when empty.
const bulletLink = (title: string, url: string, note?: string): string => {
  if (note === undefined || note === '') return `- [${title}](${url})`;

  return `- [${title}](${url}): ${note}`;
};

const aboutSection = (baseUrl: string, profile?: Profile): string => {
  const note = profile === undefined ? undefined : `${profile.now} / ${profile.team}`;

  return ['## About', bulletLink('about napochaan', `${baseUrl}/about`, note), bulletLink('privacy policy', `${baseUrl}/privacy`, privacy.description)].join('\n');
};

const linkSection = (heading: string, lines: readonly string[]): string => [`## ${heading}`, ...lines].join('\n');

// Works / News / Blog above are truncated; point at the complete listings.
const archiveSection = (baseUrl: string): string =>
  linkSection('Full archive', [
    bulletLink('all works', `${baseUrl}/works`, `全制作の一覧（上記 Works は直近 ${WORKS_LIMIT} 件のみ）`),
    bulletLink('all blog posts', `${baseUrl}/blog`, '全記事の一覧'),
    bulletLink('gallery', `${baseUrl}/gallery`, 'ギャラリー'),
    bulletLink('llms-full.txt', `${baseUrl}/llms-full.txt`, '全 works・news・blog の本文を含む完全版'),
  ]);

const feedsSection = (baseUrl: string): string =>
  linkSection('Feeds', [
    bulletLink('news feed', `${baseUrl}/news/rss.xml`, 'RSS'),
    bulletLink('blog feed', `${baseUrl}/blog/rss.xml`, 'RSS'),
    bulletLink('works feed', `${baseUrl}/works/rss.xml`, 'RSS'),
  ]);

export const buildLLMsTxt = ({ baseUrl, news, blog, works, profile }: BuildLLMsTxtArgs): string => {
  const newsLines = news.slice(0, LATEST_LIMIT).map((item) => bulletLink(item.title, resolveNewsURL(item, baseUrl), `${item.date} · ${item.category}`));
  const blogLines = blog.slice(0, LATEST_LIMIT).map((post) => bulletLink(post.title, `${baseUrl}/blog/${post.slug}`, post.excerpt));
  const worksLines = works.slice(0, WORKS_LIMIT).map((work) => bulletLink(work.title, `${baseUrl}/works/${work.slug}`, workNote(work)));

  const sections = [
    '# napochaan',
    `> ${summaryFor(profile)}`,
    aboutSection(baseUrl, profile),
    buildContactSection(baseUrl, news),
    linkSection('Works', worksLines),
    linkSection('News', newsLines),
    linkSection('Blog', blogLines),
    archiveSection(baseUrl),
    feedsSection(baseUrl),
  ];

  return `${sections.join('\n\n')}\n`;
};
