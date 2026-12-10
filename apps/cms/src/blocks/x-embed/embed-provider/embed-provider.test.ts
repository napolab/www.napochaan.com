import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical';
import { err, ok } from 'neverthrow';
import { describe, expect, it } from 'vitest';

import { createLinkEmbedTransform } from '@utils/lexical/link-embed';
import { blogEditorFeatures } from '@lib/payload/editor-features';

import { formatXEmbedMarkdown } from '../markdown-format';

import { xEmbedProvider } from '.';

import type { StandaloneLink } from '@utils/lexical/link-embed';
import type { SanitizedServerEditorConfig } from '@payloadcms/richtext-lexical';
import type { Blog } from '@payload-types';

const ID = '1234567890123456789';
const URL_HTTPS = `https://x.com/naporitan/status/${ID}`;

const linkOf = (url: string, caption = ''): StandaloneLink => ({ url, caption });

// provider 単体の契約(prefix-match-processor): X ポスト URL なら ok(block fields)、
// そうでなければ err(link) — null/boolean/throw は返さない。
describe('xEmbedProvider.run: matching URLs', () => {
  it('returns x-embed fields for a status URL, omitting the caption key when empty', () => {
    expect(xEmbedProvider.run(linkOf(URL_HTTPS))).toEqual(ok({ blockType: 'x-embed', url: URL_HTTPS }));
  });

  it('includes the caption when present', () => {
    expect(xEmbedProvider.run(linkOf(URL_HTTPS, 'VJ'))).toEqual(ok({ blockType: 'x-embed', url: URL_HTTPS, caption: 'VJ' }));
  });

  it('accepts twitter.com, /i/status/ and query-string forms, storing the url as written (no normalization)', () => {
    const twitter = `https://twitter.com/naporitan/status/${ID}`;
    const handleless = `https://x.com/i/status/${ID}`;
    const withQuery = `${URL_HTTPS}?s=20&t=abc`;
    expect(xEmbedProvider.run(linkOf(twitter))).toEqual(ok({ blockType: 'x-embed', url: twitter }));
    expect(xEmbedProvider.run(linkOf(handleless))).toEqual(ok({ blockType: 'x-embed', url: handleless }));
    expect(xEmbedProvider.run(linkOf(withQuery))).toEqual(ok({ blockType: 'x-embed', url: withQuery }));
  });

  it('never emits an id field (the generic layer assigns ids)', () => {
    const result = xEmbedProvider.run(linkOf(URL_HTTPS));
    expect(result.isOk() ? result.value : undefined).not.toHaveProperty('id');
  });
});

describe('xEmbedProvider.run: non-matching URLs return err(link) untouched', () => {
  const rejects = (link: StandaloneLink) => {
    expect(xEmbedProvider.run(link)).toEqual(err(link));
  };

  it('rejects a YouTube URL (disjoint from X URLs)', () => {
    rejects(linkOf('https://www.youtube.com/watch?v=dQw4w9WgXcQ', 'a video'));
  });

  it('rejects an X profile URL (not a post)', () => {
    rejects(linkOf('https://x.com/naporitan'));
  });

  it('rejects an http (non-https) URL', () => {
    rejects(linkOf(`http://x.com/naporitan/status/${ID}`));
  });

  it('rejects a URL with trailing prose (the whole candidate must be the URL)', () => {
    rejects(linkOf(`${URL_HTTPS} を見て`));
  });

  it('rejects plain prose and the empty string', () => {
    rejects(linkOf('こんにちは'));
    rejects(linkOf(''));
  });
});

// ここから下は provider を実 Markdown import + 汎用 transform に組み込んだ統合確認。
// 汎用層(tree walk・qualifying 判定)の網羅は
// src/utils/lexical/link-embed/link-embed.test.ts の責務。
const buildEditorConfig = async (): Promise<SanitizedServerEditorConfig> => {
  const config = { collections: [{ slug: 'media', admin: {}, upload: {}, fields: [] }], blocks: [] } as unknown as Parameters<typeof editorConfigFactory.fromFeatures>[0]['config'];

  return editorConfigFactory.fromFeatures({ config, features: blogEditorFeatures });
};

const toLexical = async (markdown: string): Promise<Blog['body']> => {
  const editorConfig = await buildEditorConfig();

  return convertMarkdownToLexical({ editorConfig, markdown }) as Blog['body'];
};

const transform = createLinkEmbedTransform([xEmbedProvider], () => 'test-id');

const blockOf = (url: string, caption?: string) => ({
  type: 'block',
  version: 2,
  format: '',
  fields: caption === undefined ? { blockType: 'x-embed', url, id: 'test-id' } : { blockType: 'x-embed', url, caption, id: 'test-id' },
});

describe('x provider through the link-embed transform: export → import round-trip', () => {
  const roundTrip = async (url: string, caption: string) => {
    const markdown = formatXEmbedMarkdown(url, caption);
    const body = transform(await toLexical(markdown));

    return body.root.children;
  };

  it('round-trips a caption-less embed', async () => {
    expect(await roundTrip(URL_HTTPS, '')).toEqual([blockOf(URL_HTTPS)]);
  });

  it('round-trips a plain caption', async () => {
    expect(await roundTrip(URL_HTTPS, 'VJ')).toEqual([blockOf(URL_HTTPS, 'VJ')]);
  });

  it('round-trips a caption containing ] (exported as \\], restored by the transform)', async () => {
    expect(await roundTrip(URL_HTTPS, 'a ] b')).toEqual([blockOf(URL_HTTPS, 'a ] b')]);
  });

  it('round-trips a caption-less emphasis-prone URL verbatim (exported backslash-escaped)', async () => {
    expect(await roundTrip('https://x.com/_a_/status/1', '')).toEqual([blockOf('https://x.com/_a_/status/1')]);
    expect(await roundTrip('https://x.com/naporitan/status/1?t=a~~b~~', '')).toEqual([blockOf('https://x.com/naporitan/status/1?t=a~~b~~')]);
  });

  it('round-trips a caption with emphasis markers verbatim (exported backslash-escaped)', async () => {
    expect(await roundTrip(URL_HTTPS, '@_napo_ の VJ')).toEqual([blockOf(URL_HTTPS, '@_napo_ の VJ')]);
  });

  it('round-trips a captioned emphasis-prone URL as written (link destinations are not mangled)', async () => {
    expect(await roundTrip('https://x.com/_a_/status/1', 'cap')).toEqual([blockOf('https://x.com/_a_/status/1', 'cap')]);
  });

  // 既知の限界(youtube-embed と同じ lexical link node の制約): link importRegExp が
  // リンクテキストに [ を許さないため、[ を含む caption は埋め込みに戻らない。
  it('a caption containing [ cannot round-trip: the paragraph stays untouched (known lexical limitation)', async () => {
    expect(await roundTrip(URL_HTTPS, 'a [b] c')).toEqual([expect.objectContaining({ type: 'paragraph' })]);
  });

  // 実測: 素の emphasis-prone URL 行は italic transformer で 3 text node に分割され、
  // transform は何もできない(だから export 側で正規化し、write 側で reject する)。
  it('a bare emphasis-prone URL line is split by lexical and is not embedded (measured)', async () => {
    const body = transform(await toLexical('https://x.com/_a_/status/1'));
    expect(body.root.children).toEqual([
      expect.objectContaining({
        type: 'paragraph',
        children: [expect.objectContaining({ text: 'https://x.com/' }), expect.objectContaining({ text: 'a' }), expect.objectContaining({ text: '/status/1' })],
      }),
    ]);
  });
});
