import { describe, expect, it } from 'vitest';

import * as golddisc from '../blog/golddisc';
import { renderEndpoint } from '../../test-utils/astro-container';

import type { AstroComponentFactory } from 'astro/runtime/server/index.js';

const endpoint = golddisc as unknown as AstroComponentFactory;

describe('/blog/golddisc', () => {
  it.each(['/blog/golddisc', '/blog/golddisc/'])('redirects %s to the new slug with 301', async (path) => {
    const res = await renderEndpoint(endpoint, path);
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/blog/golddisc-night-ring-world');
  });

  it('keeps the query string', async () => {
    const res = await renderEndpoint(endpoint, '/blog/golddisc/?utm_source=x');
    expect(res.headers.get('location')).toBe('/blog/golddisc-night-ring-world?utm_source=x');
  });
});
