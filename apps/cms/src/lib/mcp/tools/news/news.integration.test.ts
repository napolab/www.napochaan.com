import { editorConfigFactory } from '@payloadcms/richtext-lexical';
import { describe, expect, it, vi } from 'vitest';

import { blogEditorFeatures } from '../../../payload/editor-features';
import { createMarkdownCodec } from '../../markdown';

import { createNewsToolHandlers } from '.';

import type { NewsBody, NewsToolDeps } from '.';
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

// 本文中の動画は画像と同じ upload node + ![media:<id>](alt)。本物の editorConfig で
// get_news → update_news を往復させ、node が保たれることを固定する。
const VIDEO = { id: 7, alt: 'ライブの様子', filename: 'clip.mp4', mimeType: 'video/mp4' };
const BODY_MARKDOWN = `前の段落\n\n![media:${VIDEO.id}](${VIDEO.alt})\n\n後の段落`;

const createHandlers = async () => {
  const config = { collections: [{ slug: 'media', admin: {}, upload: {}, fields: [] }], blocks: [] } as unknown as Parameters<typeof editorConfigFactory.fromFeatures>[0]['config'];
  const codec = createMarkdownCodec<NewsBody>(await editorConfigFactory.fromFeatures({ config, features: blogEditorFeatures }));
  const payload = {
    find: vi.fn(async ({ collection }: { collection: string }) => ({ docs: collection === 'media' ? [VIDEO] : [] })),
    findByID: vi.fn(),
    create: vi.fn(async (_args: { data: { body: SerializedEditorState } }) => ({ id: 5, slug: 'n' })),
    update: vi.fn(async (_args: { collection: string; data: { body: SerializedEditorState } }) => ({ id: 5, slug: 'n' })),
  };
  const deps = { payload, user: { id: 1 }, codec, webOrigin: 'https://stg.napochaan.com', cmsOrigin: 'https://cms-stg.napochaan.com' } as unknown as NewsToolDeps;

  return { payload, codec, handlers: createNewsToolHandlers(deps) };
};

const newsDoc = (body: SerializedEditorState) => ({
  id: 5,
  slug: 'n',
  title: 't',
  category: 'notification',
  publishedAt: '2026-09-01T00:00:00.000Z',
  pinned: false,
  url: null,
  body,
  _status: 'draft',
});

const uploadNode = expect.objectContaining({ type: 'upload', relationTo: 'media', value: VIDEO.id });

describe('news body with a video upload (real editorConfig)', () => {
  it('stays editable and survives get_news → update_news unchanged', async () => {
    const { payload, codec, handlers } = await createHandlers();
    const body = codec.toLexical(BODY_MARKDOWN.replace(VIDEO.alt, ''));
    expect(body.root.children).toEqual([expect.objectContaining({ type: 'paragraph' }), uploadNode, expect.objectContaining({ type: 'paragraph' })]);
    payload.findByID.mockResolvedValue(newsDoc(body));

    const got = await handlers.getNews({ id: 5 });
    const read = JSON.parse(got.content[0]?.text ?? '{}') as { bodyEditable: boolean; bodyMarkdown: string };
    expect(read.bodyEditable).toBe(true);
    expect(read.bodyMarkdown.trim()).toBe(BODY_MARKDOWN);

    const updated = await handlers.updateNews({ id: 5, bodyMarkdown: read.bodyMarkdown });
    expect(updated.isError).toBeUndefined();
    expect(payload.update).toHaveBeenCalledTimes(1);
    expect(payload.update.mock.calls[0]?.[0].collection).toBe('news');
    expect(payload.update.mock.calls[0]?.[0].data.body.root.children).toEqual([expect.objectContaining({ type: 'paragraph' }), uploadNode, expect.objectContaining({ type: 'paragraph' })]);
  });
});
