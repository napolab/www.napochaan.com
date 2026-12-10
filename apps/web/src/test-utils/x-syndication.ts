import { vi } from 'vitest';

import { X_SYNDICATION_ENDPOINT } from '@utils/x-embed/syndication';

// Rendering a rich-text body with an X post looks its height up on X's syndication
// endpoint (rich-text.astro → resolveXEmbedReserve). Tests answer from fixtures instead:
// a post ID in `posts` gets its document, any other ID a 404 (→ no reserve). Any other
// URL fails the test, so a render can never reach the network.
export const stubXSyndication = (posts: Readonly<Record<string, unknown>>) => {
  const fetchMock = vi.fn<typeof fetch>(async (input) => {
    const url = new URL(input instanceof Request ? input.url : `${input}`);
    if (`${url.origin}${url.pathname}` !== X_SYNDICATION_ENDPOINT) throw new Error(`unexpected fetch ${url}`);
    const post = posts[url.searchParams.get('id') ?? ''];

    return post === undefined ? new Response('not found', { status: 404 }) : Response.json(post);
  });
  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
};
