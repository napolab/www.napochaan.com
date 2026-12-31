import type { WorkRow } from '../../work-row';

// Newest first: year, then the precise date when both have one.
const byRecencyDesc = (a: WorkRow, b: WorkRow): number => {
  if (a.year !== b.year) return b.year - a.year;

  return (b.date ?? '').localeCompare(a.date ?? '');
};

// Known subjects that recur across works (client / person / series / theme). Aliases are
// matched against NFKC-lowercased `slug title description`, so `VRC` and `VRChat` collapse
// to one topic. Weighted higher than auto-extracted tokens.
const TOPICS: readonly { key: string; pattern: RegExp }[] = [
  { key: 'ahub', pattern: /ahub|エイハブ/ },
  { key: 'shiino-mirin', pattern: /椎乃味醂|shiino/ },
  { key: 'aoide', pattern: /aoide|アオイデ/ },
  { key: 'vrchat', pattern: /vrchat|\bvrc\b|ブイアールチャット/ },
  { key: 'vocacolle', pattern: /vocacolle|ボカコレ/ },
  { key: 'natori-sana', pattern: /natori[\s-]?sana|名取さな/ },
  { key: 'booth2booth', pattern: /booth\s?2\s?booth|booth\s?to\s?booth/ },
  { key: 'obs', pattern: /\bobs\b/ },
  { key: 'surface-mapper', pattern: /surface[\s-]?mapper/ },
];

const TOPIC_WEIGHT = 3;
const TOKEN_WEIGHT = 1;
// A token shared by more works than this is a common word, not a distinguishing subject.
const MAX_TOKEN_DOCUMENT_FREQUENCY = 5;

// Words that say what kind of thing was made rather than what it is about.
const GENERIC_TOKENS: ReadonlySet<string> = new Set([
  'website',
  'site',
  'web',
  'webサイト',
  'the',
  'and',
  'for',
  'with',
  'live',
  'oneman',
  'production',
  'support',
  'ver',
  'html',
  'css',
  'tsx',
  'api',
  'ウェブ',
  'サイト',
  'ライブ',
  'イベント',
  'ワールド',
  'ゲーム',
  'ディスプレイ',
  'プラグイン',
  'リアル',
  'エージェント',
]);

const normalize = (work: WorkRow): string => `${work.slug.replaceAll('-', ' ')} ${work.title} ${work.description ?? ''}`.normalize('NFKC').toLowerCase();

const tokensOf = (text: string): Set<string> => {
  const ascii = text.match(/[a-z][a-z0-9]{2,}/g) ?? [];
  const katakana = text.match(/[ァ-ヺー]{3,}/g) ?? [];

  return new Set([...ascii, ...katakana].filter((token) => !GENERIC_TOKENS.has(token)));
};

type Profile = { topics: ReadonlySet<string>; tokens: ReadonlySet<string> };

const profileOf = (work: WorkRow): Profile => {
  const text = normalize(work);

  return { topics: new Set(TOPICS.filter(({ pattern }) => pattern.test(text)).map(({ key }) => key)), tokens: tokensOf(text) };
};

const countShared = <T>(a: ReadonlySet<T>, b: ReadonlySet<T>, accept: (item: T) => boolean = () => true): number => [...a].filter((item) => b.has(item) && accept(item)).length;

// Works ranked by shared distinctive keywords with `work`, most relevant first. Works with
// no shared keyword are dropped. Ties: same type, newest, then id — fully deterministic.
const rankByKeywords = (others: readonly WorkRow[], work: WorkRow): WorkRow[] => {
  const profiles = new Map(others.map((candidate) => [candidate.id, profileOf(candidate)]));
  const frequency = new Map<string, number>();
  for (const { tokens } of profiles.values()) {
    for (const token of tokens) frequency.set(token, (frequency.get(token) ?? 0) + 1);
  }
  const own = profileOf(work);
  const isDistinctive = (token: string): boolean => (frequency.get(token) ?? 0) <= MAX_TOKEN_DOCUMENT_FREQUENCY;
  const scoreOf = (candidate: WorkRow): number => {
    const profile = profiles.get(candidate.id);
    if (profile === undefined) return 0;

    return countShared(own.topics, profile.topics) * TOPIC_WEIGHT + countShared(own.tokens, profile.tokens, isDistinctive) * TOKEN_WEIGHT;
  };
  const scored = others.map((candidate) => ({ candidate, score: scoreOf(candidate) })).filter(({ score }) => score > 0);

  return scored
    .sort((a, b) => {
      if (a.score !== b.score) return b.score - a.score;
      const typeDiff = Number(b.candidate.type === work.type) - Number(a.candidate.type === work.type);
      if (typeDiff !== 0) return typeDiff;

      return byRecencyDesc(a.candidate, b.candidate) || a.candidate.id.localeCompare(b.candidate.id);
    })
    .map(({ candidate }) => candidate);
};

// Works related to `work`, excluding itself: first those sharing distinctive keywords
// (client / person / series / theme from slug, title, description), most shared first;
// then, for the remaining slots, same-type works in input order, then the other works
// most recent first, so every work links to `limit` others (fewer only when the whole
// archive is smaller). Pure and deterministic.
export const relatedWorks = (works: readonly WorkRow[], work: WorkRow, limit = 3): WorkRow[] => {
  const others = works.filter((candidate) => candidate.id !== work.id);
  const keyword = rankByKeywords(others, work).slice(0, limit);
  if (keyword.length >= limit) return keyword;

  const chosen = new Set(keyword.map((candidate) => candidate.id));
  const rest = others.filter((candidate) => !chosen.has(candidate.id));
  const sameType = rest.filter((candidate) => candidate.type === work.type);
  const fill = rest.filter((candidate) => candidate.type !== work.type).sort(byRecencyDesc);

  return [...keyword, ...sameType, ...fill].slice(0, limit);
};
