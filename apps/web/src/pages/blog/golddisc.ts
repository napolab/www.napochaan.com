import type { APIRoute } from 'astro';

// The post was re-slugged: /blog/golddisc → /blog/golddisc-night-ring-world, permanent
// 301, query kept. A static route beats `blog/[slug]`, and Astro's default
// `trailingSlash: 'ignore'` makes `/blog/golddisc/` hit it too. An endpoint rather than
// astro.config `redirects` for the same reason as `logs.ts` (the assets `_redirects`
// layer would answer before the worker and skip its `no-store` on ≥300).
export const ALL: APIRoute = ({ request }) => new Response(null, { status: 301, headers: { Location: `/blog/golddisc-night-ring-world${new URL(request.url).search}` } });
