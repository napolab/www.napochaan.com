import { createMiddleware } from 'hono/factory';

// Basic hardening headers for every Worker response (HTML, feeds, `.md`, OG images,
// 404 / 500, redirects). Deliberately NOT here: HSTS (hard to take back), a strict CSP
// (the preview frame plugin owns `frame-ancestors`), and X-Frame-Options (the cms
// Live Preview embeds the preview pages in an iframe).
//
// Permissions-Policy disables only features the site never uses. Not listed on purpose:
// clipboard-write (copy buttons), fullscreen / picture-in-picture / encrypted-media /
// accelerometer / gyroscope (the YouTube embed's `allow`), and web-share (share bar).
//
// Static assets never reach the Worker; `public/_headers` (`/*`) repeats these values.
// `src/utils/security-headers/security-headers-sync.test.ts` asserts the two stay identical.
export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
} as const;

// A WebSocket upgrade (cursor routes) carries a non-standard `webSocket` property that
// rebuilding the response would drop.
const isUpgrade = (res: Response): boolean => res.status === 101;

export const securityHeaders = () =>
  createMiddleware(async (c, next) => {
    await next();

    if (isUpgrade(c.res)) return;

    // Post-finalization c.header() rebuilds the response (see weaken-etag.ts). An
    // upstream value (e.g. a cms media response) wins over the default.
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (c.res.headers.has(name)) continue;
      c.header(name, value);
    }
  });
