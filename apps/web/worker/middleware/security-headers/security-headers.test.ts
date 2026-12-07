import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';

import { SECURITY_HEADERS, securityHeaders } from '.';

const build = (respond: () => Response) => new Hono().use('*', securityHeaders()).all('*', () => respond());

describe('securityHeaders', () => {
  it('adds all three headers to a page response', async () => {
    const res = await build(() => new Response('<html></html>')).request('/about');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(res.headers.get('Permissions-Policy')).toBe('camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  });

  it.each([404, 500, 308, 302])('adds them to a %i too', async (status) => {
    const res = await build(() => new Response(null, { status })).request('/x');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('keeps existing Cache-Control / Link / Content-Type untouched', async () => {
    const res = await build(
      () => new Response('x', { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=3600', Link: '</a>; rel="preload"', 'Content-Type': 'text/markdown; charset=utf-8' } }),
    ).request('/a.md');
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=0, s-maxage=3600');
    expect(res.headers.get('Link')).toBe('</a>; rel="preload"');
    expect(res.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
  });

  it('does not override a value the upstream already set', async () => {
    const res = await build(() => new Response('x', { headers: { 'Referrer-Policy': 'no-referrer' } })).request('/x');
    expect(res.headers.get('Referrer-Policy')).toBe('no-referrer');
  });

  it('never adds HSTS, CSP or X-Frame-Options', async () => {
    const res = await build(() => new Response('x')).request('/x');
    expect(res.headers.get('Strict-Transport-Security')).toBeNull();
    expect(res.headers.get('Content-Security-Policy')).toBeNull();
    expect(res.headers.get('X-Frame-Options')).toBeNull();
  });

  it('does not disable features the site uses', () => {
    const policy = SECURITY_HEADERS['Permissions-Policy'];
    for (const used of ['clipboard-write', 'fullscreen', 'picture-in-picture', 'encrypted-media', 'accelerometer', 'gyroscope', 'web-share']) {
      expect(policy).not.toContain(used);
    }
  });
});
