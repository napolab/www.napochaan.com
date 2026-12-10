import { X_SYNDICATION_ENDPOINT } from '@utils/x-embed/syndication';

// Safety net for the `astro` vitest project: a page or component render that reaches an
// X post embed looks its height up on X's syndication endpoint. Tests that care stub it
// (./x-syndication); anything else gets a 404 here (→ the default 16rem reserve) instead
// of a real network request. `vi.unstubAllGlobals()` restores this guard, not the raw fetch.
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init) => {
  const url = input instanceof Request ? input.url : `${input}`;
  if (url.startsWith(X_SYNDICATION_ENDPOINT)) return new Response('blocked in tests', { status: 404 });

  return realFetch(input, init);
};
