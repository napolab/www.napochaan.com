import { afterEach, describe, expect, it, vi } from 'vitest';

import { createRenderFreshness } from '@lib/render-freshness';
import { runWithRequestContext } from '@lib/request-context';
import { estimateXEmbedReserve } from '@utils/x-embed/reserve';
import post from '@utils/x-embed/reserve/fixtures/1585341984679469056.json';
import { parseXSyndicationPost } from '@utils/x-embed/syndication';

import { resolveXEmbedReserve } from './index';

const answering = (response: () => Response) => ({ fetch: vi.fn<typeof fetch>(async () => response()) });

const silenceWarnings = () => vi.spyOn(console, 'warn').mockImplementation(() => undefined);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('resolveXEmbedReserve', () => {
  it('estimates the reserve from the syndication data, leaving the page TTL alone', async () => {
    const markShortLived = vi.fn();
    const reserve = await resolveXEmbedReserve('1585341984679469056', { syndication: answering(() => Response.json(post)), markShortLived });
    expect(reserve).toEqual(estimateXEmbedReserve(parseXSyndicationPost(post)._unsafeUnwrap()));
    expect(reserve?.mediaRatio).toBe(0.5625);
    expect(markShortLived).not.toHaveBeenCalled();
  });

  it('is undefined and warns once when the lookup fails', async () => {
    const warn = silenceWarnings();
    const reserve = await resolveXEmbedReserve('20', { syndication: answering(() => new Response('', { status: 404 })), markShortLived: vi.fn() });
    expect(reserve).toBeUndefined();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toContain('status 20');
  });

  it('is undefined without a warning for an uncalibrated shape', async () => {
    const warn = silenceWarnings();
    const reserve = await resolveXEmbedReserve('20', { syndication: answering(() => Response.json({ ...post, card: {} })), markShortLived: vi.fn() });
    expect(reserve).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  // A transient failure renders the page without the reserve: it must not be pinned
  // for the long cms TTL. A stable answer about the post is fine to cache.
  it.each([
    ['a timeout / network failure', () => Promise.reject(new TypeError('network'))],
    ['a 429', async () => new Response('', { status: 429 })],
    ['a 503', async () => new Response('', { status: 503 })],
  ])('shortens the page TTL on %s', async (_, respond) => {
    silenceWarnings();
    const markShortLived = vi.fn();
    await resolveXEmbedReserve('20', { syndication: { fetch: vi.fn<typeof fetch>(respond) }, markShortLived });
    expect(markShortLived).toHaveBeenCalledOnce();
  });

  it.each([
    ['a 404', () => new Response('', { status: 404 })],
    ['a 400', () => new Response('', { status: 400 })],
    ['a tombstone', () => Response.json({ __typename: 'TweetTombstone' })],
    ['an unparseable document', () => Response.json({ __typename: 'Tweet' })],
    ['an uncalibrated shape', () => Response.json({ ...post, card: {} })],
  ])('keeps the page TTL on %s', async (_, response) => {
    silenceWarnings();
    const markShortLived = vi.fn();
    await resolveXEmbedReserve('20', { syndication: answering(response), markShortLived });
    expect(markShortLived).not.toHaveBeenCalled();
  });

  it('marks the request being rendered by default', async () => {
    silenceWarnings();
    const freshness = createRenderFreshness();
    const context = { env: {} as unknown as Cloudflare.Env, ctx: undefined, request: new Request('http://localhost/'), freshness };
    await runWithRequestContext(context, async () => resolveXEmbedReserve('20', { syndication: answering(() => new Response('', { status: 502 })) }));
    expect(freshness.isShortLived()).toBe(true);
  });

  // rich-text.astro awaits every lookup with Promise.all: a throw here would 500 the page.
  it('never throws: a throwing fetch or estimator is warned about and reserves nothing', async () => {
    const warn = silenceWarnings();
    const throwingFetch = vi.fn<typeof fetch>(() => {
      throw new Error('sync throw');
    });
    await expect(resolveXEmbedReserve('20', { syndication: { fetch: throwingFetch }, markShortLived: vi.fn() })).resolves.toBeUndefined();
    const throwingEstimate = () => {
      throw new Error('estimator bug');
    };
    await expect(resolveXEmbedReserve('20', { syndication: answering(() => Response.json(post)), estimate: throwingEstimate, markShortLived: vi.fn() })).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
