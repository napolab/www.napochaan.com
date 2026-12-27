import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import post1585341984679469056 from '@utils/x-embed/reserve/fixtures/1585341984679469056.json';
import post20 from '@utils/x-embed/reserve/fixtures/20.json';
import post2126591228733177925 from '@utils/x-embed/reserve/fixtures/2126591228733177925.json';

import { richTextSample } from '../../features/colophon/demos/rich-text-sample';
import { renderComponent } from '../../test-utils/astro-container';
import { renderReactMarkup, stripIslands } from '../../test-utils/island-parity';
import { stubXSyndication } from '../../test-utils/x-syndication';
import { RichText as RichTextReact } from './index';
import RichText from './rich-text.astro';

import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

const text = (value: string) => ({ type: 'text', text: value, format: 0, style: '', mode: 'normal', detail: 0, version: 1 });
const paragraph = (value: string) => ({ type: 'paragraph', children: [text(value)], format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0 });
const heading = (tag: string, value: string) => ({ type: 'heading', tag, children: [text(value)], format: '', indent: 0, version: 1, direction: 'ltr' });
const media = { url: '/m/a.jpg', alt: 'alt a', width: 640, height: 360, mimeType: 'image/jpeg' };
const doc = (children: unknown[]): SerializedEditorState => JSON.parse(JSON.stringify({ root: { type: 'root', children, direction: 'ltr', format: '', indent: 0, version: 1 } }));

const render = async (children: unknown[]): Promise<string> => renderComponent(RichText, { props: { data: doc(children) } });

// The container's direct children, as opening tags (islands are display: contents).
const topLevelTags = (html: string): string[] => {
  const inner = html.replace(/^<div[^>]*>/, '').replace(/<\/div>$/, '');
  return [...inner.matchAll(/<(h[1-6]|p|figure|div)\b/g)].map((match) => match[1] ?? '');
};

const xEmbed = (id: string, url: string) => ({ type: 'block', fields: { id, blockType: 'x-embed', url }, format: '', version: 2 });

describe('rich-text.astro', () => {
  beforeEach(() => {
    stubXSyndication({ '20': post20, '2126591228733177925': post2126591228733177925, '1585341984679469056': post1585341984679469056 });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('renders paragraphs server-only (no islands)', async () => {
    const html = await render([paragraph('first'), paragraph('second')]);
    expect(html).toContain('first');
    expect(html).toContain('second');
    expect(html).not.toContain('<astro-island');
  });

  it('renders a heading as a direct child with its slug id and a <copy-hash-button> element inside', async () => {
    const html = await render([paragraph('lead'), heading('h2', 'Hello World'), paragraph('after')]);
    expect(html).toMatch(/<h2 id="hello-world" data-level="2" class="[^"]+">\s*<copy-hash-button class="[^"]+" slug="hello-world" anchored><button [^>]*aria-label="この見出しへのリンクをコピー"/);
    expect(html).toMatch(/Hello World<\/span><\/h2>/);
    expect(html.match(/<copy-hash-button /g)).toHaveLength(1);
    expect(html).not.toContain('<astro-island');
    // The element lives inside the heading: the heading itself is a sibling of the paragraphs.
    expect(html.indexOf('<h2')).toBeLessThan(html.indexOf('<copy-hash-button'));
  });

  it('renders an image upload as a static figure whose only island is the Lightbox', async () => {
    const html = await render([{ type: 'upload', value: media, fields: { caption: 'cap' }, relationTo: 'media', version: 3, format: '', id: 'u' }]);
    expect(html).toMatch(/<figure [^>]*data-variant="cover" data-fit="intrinsic"/);
    expect(html).toMatch(/<astro-island [^>]*component-export="LightboxIsland"/);
    expect(html).toMatch(/<img [^>]*alt="alt a"/);
    expect(html).toContain('>cap</figcaption>');
  });

  it('renders a video upload as a static native player between its siblings, with no island', async () => {
    const video = {
      type: 'upload',
      value: { url: '/m/a.mp4', filename: 'a.mp4', alt: 'alt v', mimeType: 'video/mp4' },
      fields: { caption: 'cap' },
      relationTo: 'media',
      version: 3,
      format: '',
      id: 'v',
    };
    const html = await render([paragraph('before'), video, paragraph('after')]);
    expect(html).toMatch(/<video [^>]*src="\/m\/a\.mp4#t=0\.001"/);
    expect(html).toMatch(/<video [^>]*aria-label="alt v"/);
    expect(html).toMatch(/<video [^>]*controls/);
    expect(html).toContain('>cap</figcaption>');
    expect(html).not.toContain('<astro-island');
    expect(topLevelTags(html)).toEqual(['p', 'figure', 'div', 'p']);
  });

  it('renders an image row as a row of zoomable figures', async () => {
    const html = await render([
      { type: 'block', fields: { id: 'r', blockType: 'image-row', cells: [{ image: media, caption: 'one' }, { image: { ...media, url: '/m/b.jpg' } }] }, format: '', version: 2 },
    ]);
    expect(html.match(/component-export="LightboxIsland"/g)).toHaveLength(2);
    expect(html.match(/<figure /g)).toHaveLength(2);
  });

  it('renders an X post embed as a direct <x-embed> child around the fallback figure, with no island', async () => {
    const x = { type: 'block', fields: { id: 'x', blockType: 'x-embed', url: 'https://x.com/jack/status/20', caption: 'first post' }, format: '', version: 2 };
    const html = await render([paragraph('before'), x, paragraph('after')]);
    expect(html).not.toContain('<astro-island');
    expect(html.match(/<x-embed /g)).toHaveLength(1);
    // The element sits between the paragraphs as a container child, not inside one.
    expect(html).toMatch(/<\/p><x-embed class="[^"]+" status-id="20"[^>]*><figure class="[^"]+"><div class="[^"]+" data-x-embed-target(="")?><a [^>]*href="https:\/\/x\.com\/jack\/status\/20"/);
    expect(html).toMatch(/<a [^>]*target="_blank"[^>]*>/);
    expect(html).toMatch(/<a [^>]*data-x-embed-fallback[^>]*>/);
    expect(html).toContain('@jack のポストを X で見る');
    expect(html).toContain('>first post</figcaption></figure></x-embed>');
    expect(html).toContain('converters/x-embed/x-embed.astro?astro&type=script');
  });

  // The reserved height rides on the <x-embed> wrapper (not the React XEmbed markup).
  it('reserves the post height on <x-embed> from its syndication data', async () => {
    const html = await render([xEmbed('a', 'https://x.com/elonmusk/status/1585341984679469056')]);
    expect(html).toMatch(
      /<x-embed class="[^"]+" status-id="1585341984679469056" data-reserve style="--x-embed-fixed-phone: \d+px; --x-embed-fixed-narrow: \d+px; --x-embed-fixed-mid: \d+px; --x-embed-fixed-wide: \d+px; --x-embed-media-ratio: 0\.5625"><figure /,
    );
  });

  it('renders without a reserve (default 16rem) when the lookup fails, and warns', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const html = await render([xEmbed('a', 'https://x.com/someone/status/12345')]);
    expect(html).toMatch(/<x-embed class="[^"]+" status-id="12345"><figure /);
    // (The target's atomic class names mention the marker; the wrapper carries neither.)
    expect(html).not.toMatch(/<x-embed [^>]*data-reserve/);
    expect(html).not.toContain('style="--x-embed-');
    expect(warn).toHaveBeenCalledOnce();
  });

  it('looks every X embed up in parallel', async () => {
    const pending: Array<() => void> = [];
    const fetchMock = vi.fn<typeof fetch>(async () => new Promise<Response>((resolve) => pending.push(() => resolve(Response.json(post20)))));
    vi.stubGlobal('fetch', fetchMock);
    const rendering = render([xEmbed('a', 'https://x.com/jack/status/20'), paragraph('between'), xEmbed('b', 'https://x.com/jack/status/20')]);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    for (const resolve of pending) resolve();
    expect((await rendering).match(/ data-reserve style="/g)).toHaveLength(2);
  });

  it('drops an X embed whose URL cannot be parsed', async () => {
    const x = { type: 'block', fields: { id: 'x', blockType: 'x-embed', url: 'https://example.com/a' }, format: '', version: 2 };
    const html = await render([paragraph('before'), x]);
    expect(html).not.toContain('<x-embed');
    expect(html).not.toContain('<figure');
  });

  // widgets.js and the <x-embed> driver ship only with x-embed.astro: a body without an
  // X post carries no trace of either.
  it('carries no x-embed element or script for a body without an X post', async () => {
    const html = await render([paragraph('only text'), heading('h2', 'Title')]);
    expect(html).not.toContain('<x-embed');
    expect(html).not.toContain('x-embed.astro?astro&type=script');
    expect(html).not.toContain('platform.twitter.com');
  });

  it('keeps every block a direct child in document order', async () => {
    const html = await render([heading('h2', 'A'), paragraph('p1'), heading('h3', 'B'), paragraph('p2')]);
    expect(topLevelTags(html).filter((tag) => tag !== 'div')).toEqual(['h2', 'p', 'h3', 'p']);
  });

  // CodeBlock is an async Server Component (Shiki). React's server renderer awaits it
  // inside the static run, so the highlighted tokens land in the page HTML.
  it('renders the async Shiki code block highlighted', async () => {
    const code = { type: 'block', fields: { id: 'c', blockType: 'Code', code: 'const answer: number = 42;', language: 'typescript' }, format: '', version: 2 };
    const html = await render([paragraph('before'), code, paragraph('after')]);
    expect(html).not.toContain('[object Promise]');
    expect(html).toMatch(/<pre class="[^"]+"><code><span class="line">/);
    expect(html).toContain('style="color:var(--code-keyword)">const</span>');
    expect(html).toContain('42');
    expect(html.indexOf('before')).toBeLessThan(html.indexOf('<pre'));
    expect(html.indexOf('<pre')).toBeLessThan(html.indexOf('after'));
  });

  // Every converter the colophon sample exercises (headings, inline formats, links,
  // lists, quote, hr, upload, image-row, youtube, x-embed) except the async Shiki code block,
  // which renderToStaticMarkup cannot render.
  it('renders the same markup as the React RichText for the colophon sample', async () => {
    const data: SerializedEditorState = { root: { ...richTextSample.root, children: richTextSample.root.children.filter((node) => !JSON.stringify(node).includes('"blockType":"Code"')) } };
    const html = await renderComponent(RichText, { props: { data } });
    // The Astro twin tags its root for Zaraz's link_location; the React original has no such hook.
    expect(stripIslands(html).replace(' data-link-location="article_body"', '')).toBe(renderReactMarkup(RichTextReact, { data }));
  });
});
