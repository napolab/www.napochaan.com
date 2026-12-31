import { extractPlainText } from '@utils/lexical/extract-plain-text';

import { buildContactSection } from '../build-contact-section';
import { resolveNewsURL } from '../../../features/news/lib/resolve-news-url';

import type { Profile } from '../../../features/about/profile';
import type { Post } from '../../../features/blog/post';
import type { NewsItem } from '../../../features/news/news-item';
import type { WorkRow } from '../../../features/works/work-row';

type BuildLLMsFullTxtArgs = {
  baseUrl: string;
  news: readonly NewsItem[];
  blog: readonly Post[];
  works: readonly WorkRow[];
  profile?: Profile;
};

const FALLBACK_SUMMARY = 'napochaan のポートフォリオサイト — 制作・出演・公開のアーカイブ。';

const summaryFor = (profile?: Profile): string => {
  if (profile === undefined) return FALLBACK_SUMMARY;
  if (profile.tagline === '') return FALLBACK_SUMMARY;

  return profile.tagline;
};

const aboutSection = (profile?: Profile): string => {
  if (profile === undefined) return '## About\n\nProfile is unavailable.';

  // Coerce the optional lexical bodies at the boundary, then drop empty blocks.
  const blocks = ['## About', `**${profile.name}** (${profile.aka})`, `Now: ${profile.now} / Team: ${profile.team}`];
  const bio = extractPlainText(profile.bio ?? undefined);
  const philosophy = extractPlainText(profile.philosophy ?? undefined);
  const extra = [bio, philosophy].filter((value) => value !== '');

  return [...blocks, ...extra].join('\n\n');
};

const newsEntry = (baseUrl: string, item: NewsItem): string => {
  const url = resolveNewsURL(item, baseUrl);
  const body = extractPlainText(item.body ?? undefined);
  const lines = [`### ${item.title}`, `${item.date} · ${item.category} · ${url}`];
  if (body === '') return lines.join('\n');

  return [...lines, '', body].join('\n');
};

const blogEntry = (baseUrl: string, post: Post): string => {
  const url = `${baseUrl}/blog/${post.slug}`;
  const body = extractPlainText(post.body ?? undefined);
  const lines = [`### ${post.title}`, `${post.date} · ${url}`, '', post.excerpt];
  if (body === '') return lines.join('\n');

  return [...lines, '', body].join('\n');
};

const workEntry = (baseUrl: string, work: WorkRow): string => {
  const url = `${baseUrl}/works/${work.slug}`;

  const body = extractPlainText(work.body ?? undefined);
  const description = work.description ?? '';
  const lines = [`### ${work.title}`, `${work.type} · ${work.year} · ${url}`];
  const blocks = [description, body].filter((value) => value !== '');
  if (blocks.length === 0) return lines.join('\n');

  return [...lines, ...blocks.flatMap((block) => ['', block])].join('\n');
};

const listSection = (heading: string, entries: readonly string[]): string => {
  if (entries.length === 0) return `## ${heading}\n\nNo entries yet.`;

  return [`## ${heading}`, ...entries].join('\n\n');
};

export const buildLLMsFullTxt = ({ baseUrl, news, blog, works, profile }: BuildLLMsFullTxtArgs): string => {
  const sections = [
    '# napochaan',
    `> ${summaryFor(profile)}`,
    aboutSection(profile),
    buildContactSection(baseUrl, news),
    listSection(
      'Works',
      works.map((work) => workEntry(baseUrl, work)),
    ),
    listSection(
      'News',
      news.map((item) => newsEntry(baseUrl, item)),
    ),
    listSection(
      'Blog',
      blog.map((post) => blogEntry(baseUrl, post)),
    ),
  ];

  return `${sections.join('\n\n')}\n`;
};
