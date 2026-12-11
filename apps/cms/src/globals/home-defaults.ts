// Production copy at the time the `home` global was introduced. A dependency-free leaf so the MCP tools can import it
// (the global itself pulls in the revalidate hook). apps/web keeps the same strings
// as its per-field fallback (features/home/home-copy-defaults), so `/` renders identically
// before any admin save.
export const HOME_DEFAULTS = {
  kicker: '// おそろしき、なんでも屋 — engineer / DJ / VJ',
  name: 'napochaan',
  lead: 'さまざまな「破壊」、承っております。',
  sub: 'も～っと！ドパガキ！！！！！！！！！！！！！！(11期)',
  skills: ['TypeScript', 'React', 'Hono', 'Cloudflare', 'WebGPU'],
  now: 'DJ / VJ / グラフィック制作',
  likes: '音楽 · glitch · VRChat · コラージュ · 崩壊(pixelsort・datamosh)',
  wants: '見たことのない楽しいことを、持てる技術ぜんぶで。',
  statement: 'そのまま伝わるより、少し解釈が変わって届いてほしくて。コードも映像も音も、そのための道具。あなたの一部をください、ぼくのすべてをあげるので。',
} as const;
