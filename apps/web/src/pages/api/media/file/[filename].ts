import { getCMSClient } from '@lib/cms/client';

import type { APIRoute } from 'astro';

const PREFIX = '/api/media/file/';

// Next handed the route the segment fully decoded (decodeURIComponent). Astro's
// `params` use decodeURI, which leaves reserved escapes such as `%23` / `%3F` encoded,
// so decode the raw pathname segment instead. A malformed escape cannot name a file.
const decodeFilename = (pathname: string): string | undefined => {
  try {
    return decodeURIComponent(pathname.slice(PREFIX.length));
  } catch {
    return undefined;
  }
};

const RANGE_HEADERS = ['Range', 'If-Range'] as const;

// Range is only defined for GET (RFC 9110 14.2). Astro also answers HEAD with this route,
// and the cms read below is always a GET, so a HEAD must not carry it along.
const rangeHeadersOf = (request: Request): Record<string, string> => {
  if (request.method !== 'GET') return {};

  return Object.fromEntries(
    RANGE_HEADERS.flatMap((name) => {
      const value = request.headers.get(name);
      return value === null ? [] : [[name, value]];
    }),
  );
};

// Port of apps/web/src/app/api/media/file/[filename]/route.ts. Media originals live in
// the cms Worker's R2 bucket; this relays the cms `/media/:filename` response (status,
// headers, streamed body) as-is at the historical URL — a cms 404 stays a 404. The
// worker's media plugin fills MEDIA_POLICY on a 200 only when the cms sent no
// Cache-Control; a 404 gets the handler's `no-store` (Next sent `private, no-cache,
// no-store…`). hono's client inserts params raw, so encode the decoded name once here.
//
// Byte ranges (video playback): with Workers Cache enabled the edge strips `Range`, stores
// the full 200 and slices it itself, so the 206 / 416 relayed here serves only requests
// that skip that cache (e.g. local dev). They are `no-store` (worker/handlers/astro).
export const GET: APIRoute = async ({ url, request }) => {
  const filename = decodeFilename(url.pathname);
  if (filename === undefined) return new Response('Bad Request', { status: 400 });

  const res = await getCMSClient().media[':filename'].$get({ param: { filename: encodeURIComponent(filename) } }, { headers: rangeHeadersOf(request) });

  return new Response(res.body, { status: res.status, headers: res.headers });
};
