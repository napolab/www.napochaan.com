import { describe, expect, it } from 'vitest';

import { runWithRequestContext } from '../request-context';

import { createRenderFreshness, markRenderShortLived } from './index';

const contextWith = (freshness = createRenderFreshness()) => ({
  env: {} as unknown as Cloudflare.Env,
  ctx: undefined,
  request: new Request('http://localhost/'),
  freshness,
});

describe('render freshness', () => {
  it('starts long-lived and stays short-lived once marked', () => {
    const freshness = createRenderFreshness();
    expect(freshness.isShortLived()).toBe(false);
    freshness.markShortLived();
    freshness.markShortLived();
    expect(freshness.isShortLived()).toBe(true);
  });

  it('marks the tracker of the current request context, across awaits', async () => {
    const freshness = createRenderFreshness();
    await runWithRequestContext(contextWith(freshness), async () => {
      await Promise.resolve();
      markRenderShortLived();
    });
    expect(freshness.isShortLived()).toBe(true);
  });

  it('is a no-op outside a request or without a tracker', () => {
    expect(() => markRenderShortLived()).not.toThrow();
    const { freshness: _, ...withoutTracker } = contextWith();
    expect(() => runWithRequestContext(withoutTracker, markRenderShortLived)).not.toThrow();
  });
});
