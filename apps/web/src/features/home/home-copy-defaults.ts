// Built-in copy for the top page's Hero and `$ whoami` block. The `home` global in the cms
// (apps/cms/src/globals/home-defaults) holds the same strings as its Payload defaults; this
// is the per-field fallback when the global is missing/empty or the CMS call fails, so `/`
// renders identically before any admin save.
export type HomeCopy = {
  kicker: string;
  name: string;
  lead: string;
  sub: string;
  skills: readonly string[];
  now: string;
  likes: string;
  wants: string;
  statement: string;
};

export const homeCopyDefaults: HomeCopy = {
  kicker: '// おそろしき、なんでも屋 — engineer / DJ / VJ',
  name: 'napochaan',
  lead: 'さまざまな「破壊」、承っております。',
  sub: 'も～っと！ドパガキ！！！！！！！！！！！！！！(11期)',
  skills: ['TypeScript', 'React', 'Hono', 'Cloudflare', 'WebGPU'],
  now: 'DJ / VJ / グラフィック制作',
  likes: '音楽 · glitch · VRChat · コラージュ · 崩壊(pixelsort・datamosh)',
  wants: '見たことのない楽しいことを、持てる技術ぜんぶで。',
  statement: 'そのまま伝わるより、少し解釈が変わって届いてほしくて。コードも映像も音も、そのための道具。あなたの一部をください、ぼくのすべてをあげるので。',
};
