import { describe, expect, it, vi } from 'vitest';

import quotePost from '../reserve/fixtures/2126591228733177925.json';
import { fetchXPostSyndication, isTransientXSyndicationFailure, xSyndicationTokenOf, xSyndicationURLOf } from './index';

const fetchReturning = (response: () => Response) => vi.fn<typeof fetch>(async () => response());

describe('xSyndicationTokenOf', () => {
  // The react-tweet formula; pinned so a refactor of the arithmetic cannot drift.
  it('derives the token from the status ID', () => {
    expect(xSyndicationTokenOf('20')).toBe('6dq1a2xwd93');
    expect(xSyndicationTokenOf('2126591228733177925')).toBe('55kvsv1hsmm');
  });
});

describe('xSyndicationURLOf', () => {
  it('asks the syndication endpoint for the post, with its token, in Japanese', () => {
    const url = new URL(xSyndicationURLOf('20'));
    expect(`${url.origin}${url.pathname}`).toBe('https://cdn.syndication.twimg.com/tweet-result');
    expect(Object.fromEntries(url.searchParams)).toEqual({ id: '20', token: '6dq1a2xwd93', lang: 'ja' });
  });
});

describe('fetchXPostSyndication', () => {
  it('parses a post (the quoted post carries no __typename)', async () => {
    const result = await fetchXPostSyndication('2126591228733177925', { fetch: fetchReturning(() => Response.json(quotePost)) });
    const post = result._unsafeUnwrap();
    expect(post.text).toContain('obs plugin');
    expect(post.quoted_tweet?.mediaDetails?.[0]?.original_info).toEqual({ width: 720, height: 1280 });
  });

  it('caches on the Workers edge and bounds the wait', async () => {
    const fetchMock = fetchReturning(() => Response.json(quotePost));
    await fetchXPostSyndication('20', { fetch: fetchMock });
    const [input, init] = fetchMock.mock.calls[0] ?? [];
    expect(input).toBe(xSyndicationURLOf('20'));
    expect(init).toMatchObject({ cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 86400, '300-599': -1 } } });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  // Workers' fetch sends no User-Agent, and the endpoint answers a cache miss without
  // one with an empty 400 (measured 2026-12-10; only edge-cached hits came back 200).
  it('sends a User-Agent', async () => {
    const fetchMock = fetchReturning(() => Response.json(quotePost));
    await fetchXPostSyndication('20', { fetch: fetchMock });
    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(new Headers(init?.headers).get('user-agent')).toMatch(/\S/);
  });

  it('resolves the global fetch per call (vi.stubGlobal applies)', async () => {
    const fetchMock = fetchReturning(() => Response.json(quotePost));
    vi.stubGlobal('fetch', fetchMock);
    try {
      expect((await fetchXPostSyndication('20')).isOk()).toBe(true);
      expect(fetchMock).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it.each([
    ['a deleted / protected post (tombstone)', () => Response.json({ __typename: 'TweetTombstone', tombstone: {} }), { kind: 'tombstone', typename: 'TweetTombstone' }],
    ['a non-200 status', () => new Response('not found', { status: 404 }), { kind: 'status', status: 404 }],
    ['a body that is not JSON', () => new Response('<html>', { status: 200 }), { kind: 'invalid_json' }],
    ['a document without __typename', () => Response.json({ text: 'x' }), { kind: 'invalid_document' }],
    ['a Tweet missing the fields we read', () => Response.json({ __typename: 'Tweet', text: 'x' }), { kind: 'invalid_document' }],
  ])('is an error for %s', async (_, response, failure) => {
    const result = await fetchXPostSyndication('20', { fetch: fetchReturning(response) });
    expect(result._unsafeUnwrapErr()).toEqual(failure);
  });

  // Cancelling an errored body rejects; that must not turn the failure into a throw
  // (rich-text.astro awaits every lookup together, so a rejection would 500 the page).
  it('stays a status error when the unread body cannot be cancelled', async () => {
    const errored = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.error(new Error('stream broke'));
      },
    });
    const result = await fetchXPostSyndication('20', { fetch: fetchReturning(() => new Response(errored, { status: 503 })) });
    expect(result._unsafeUnwrapErr()).toEqual({ kind: 'status', status: 503 });
  });

  it('is unreachable when fetch rejects', async () => {
    const result = await fetchXPostSyndication('20', { fetch: vi.fn<typeof fetch>(async () => Promise.reject(new TypeError('network'))) });
    expect(result._unsafeUnwrapErr().kind).toBe('unreachable');
  });

  it('gives up after the timeout', async () => {
    const hanging = vi.fn<typeof fetch>(
      async (_input, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const result = await fetchXPostSyndication('20', { fetch: hanging, timeoutMS: 10 });
    expect(result._unsafeUnwrapErr().kind).toBe('unreachable');
  });
});

describe('isTransientXSyndicationFailure', () => {
  it.each([
    [{ kind: 'unreachable', cause: new Error('timeout') }, true],
    [{ kind: 'status', status: 429 }, true],
    [{ kind: 'status', status: 500 }, true],
    [{ kind: 'status', status: 503 }, true],
    [{ kind: 'status', status: 404 }, false],
    [{ kind: 'status', status: 400 }, false],
    [{ kind: 'status', status: 403 }, false],
    [{ kind: 'invalid_json' }, false],
    [{ kind: 'tombstone', typename: 'TweetTombstone' }, false],
    [{ kind: 'invalid_document' }, false],
  ] as const)('%o → %s', (failure, transient) => {
    expect(isTransientXSyndicationFailure(failure)).toBe(transient);
  });
});
