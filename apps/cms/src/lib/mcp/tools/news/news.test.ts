import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { News } from '../../../../collections/news';

import { NEWS_CATEGORY_OPTIONS, createNewsToolHandlers, registerNewsTools } from '.';

import type { NewsBody, NewsToolDeps } from '.';
import type { McpServer } from '@modelcontextprotocol/server';
import type { User } from '@payload-types';

const WEB_ORIGIN = 'https://stg.napochaan.com';
const CMS_ORIGIN = 'https://cms-stg.napochaan.com';

const user = { id: 1, email: 'dev@napochaan.com' } as User;

const paragraphBody = (): NewsBody => ({ root: { type: 'root', children: [{ type: 'paragraph', version: 1 }], direction: null, format: '', indent: 0, version: 1 } }) as NewsBody;

const blockBody = (): NewsBody => ({ root: { type: 'root', children: [{ type: 'block', version: 2 }], direction: null, format: '', indent: 0, version: 1 } }) as NewsBody;

const newsDoc = (overrides: Record<string, unknown> = {}) => ({
  id: 5,
  slug: 'hello-news',
  title: 'hello',
  category: 'notification',
  publishedAt: '2026-09-01T00:00:00.000Z',
  pinned: false,
  url: null,
  body: null,
  _status: 'published',
  ...overrides,
});

const createDeps = () => {
  const payload = {
    find: vi.fn().mockResolvedValue({ docs: [] }),
    findByID: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
  const codec = {
    toLexical: vi.fn((_markdown: string) => paragraphBody()),
    toMarkdown: vi.fn(() => '# md'),
  };
  const deps = { payload, user, codec, webOrigin: WEB_ORIGIN, cmsOrigin: CMS_ORIGIN } as unknown as NewsToolDeps;

  return { payload, codec, deps };
};

const parseText = (text: string | undefined): Record<string, unknown> => JSON.parse(text ?? '{}') as Record<string, unknown>;

describe('listNews', () => {
  it('publishedAt 降順・draft 込み・depth 0 で読み、JST 暦日に正規化して返す', async () => {
    const { payload, deps } = createDeps();
    payload.find.mockResolvedValue({ docs: [newsDoc({ publishedAt: '2026-08-31T15:00:00.000Z', pinned: null })] });

    const result = await createNewsToolHandlers(deps).listNews({});

    expect(payload.find).toHaveBeenCalledWith(expect.objectContaining({ collection: 'news', draft: true, where: undefined, sort: '-publishedAt', depth: 0, overrideAccess: false, user }));
    expect(parseText(result.content[0]?.text === undefined ? undefined : `{"v":${result.content[0].text}}`)['v']).toEqual([
      { id: 5, slug: 'hello-news', title: 'hello', category: 'notification', publishedAt: '2026-09-01', pinned: false, url: null, status: 'published' },
    ]);
  });

  it('status を指定すると _status で絞る', async () => {
    const { payload, deps } = createDeps();

    await createNewsToolHandlers(deps).listNews({ status: 'draft' });

    expect(payload.find).toHaveBeenCalledWith(expect.objectContaining({ where: { _status: { equals: 'draft' } } }));
  });
});

describe('getNews', () => {
  it('id で取得し本文を Markdown で返す', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(newsDoc({ body: paragraphBody() }));

    const result = await createNewsToolHandlers(deps).getNews({ id: 5 });

    expect(payload.findByID).toHaveBeenCalledWith(expect.objectContaining({ collection: 'news', id: 5, draft: true, overrideAccess: false, user, depth: 0 }));
    expect(parseText(result.content[0]?.text)).toEqual(expect.objectContaining({ id: 5, adminURL: `${CMS_ORIGIN}/collections/news/5`, bodyEditable: true, bodyMarkdown: '# md' }));
  });

  it('slug で取得できる', async () => {
    const { payload, deps } = createDeps();
    payload.find.mockResolvedValue({ docs: [newsDoc()] });

    const result = await createNewsToolHandlers(deps).getNews({ slug: 'hello-news' });

    expect(payload.find).toHaveBeenCalledWith(expect.objectContaining({ collection: 'news', where: { slug: { equals: 'hello-news' } }, limit: 1, depth: 0 }));
    expect(parseText(result.content[0]?.text)).toEqual(expect.objectContaining({ slug: 'hello-news', bodyMarkdown: '' }));
  });

  it('MCP 非対応 block を含む本文は bodyEditable: false', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(newsDoc({ body: blockBody() }));

    const result = await createNewsToolHandlers(deps).getNews({ id: 5 });

    expect(parseText(result.content[0]?.text)).toEqual(expect.objectContaining({ bodyEditable: false }));
  });

  it('id も slug も無ければ reject', async () => {
    const { deps } = createDeps();

    const result = await createNewsToolHandlers(deps).getNews({});

    expect(result.isError).toBe(true);
  });

  it('存在しなければ list_news を案内して reject', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(null);

    const result = await createNewsToolHandlers(deps).getNews({ id: 999 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('list_news');
  });
});

describe('updateNews', () => {
  it('指定フィールドだけを draft: true で渡し、本文は触らない', async () => {
    const { payload, codec, deps } = createDeps();
    payload.findByID.mockResolvedValue(newsDoc({ body: paragraphBody() }));
    payload.update.mockResolvedValue(newsDoc({ title: '新' }));

    const result = await createNewsToolHandlers(deps).updateNews({ id: 5, title: '新' });

    expect(result.isError).toBeUndefined();
    expect(payload.update).toHaveBeenCalledWith(expect.objectContaining({ collection: 'news', id: 5, draft: true, data: { title: '新' }, overrideAccess: false, user }));
    expect(codec.toLexical).not.toHaveBeenCalled();
  });

  it('category / publishedAt / pinned を渡せ、url は null でクリアできる', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(newsDoc({ url: 'https://example.com' }));
    payload.update.mockResolvedValue(newsDoc());

    await createNewsToolHandlers(deps).updateNews({ id: 5, category: 'talk', publishedAt: '2026-10-01', pinned: true, url: null });

    expect(payload.update).toHaveBeenCalledWith(expect.objectContaining({ data: { category: 'talk', publishedAt: '2026-10-01', pinned: true, url: null } }));
  });

  it('bodyMarkdown があれば codec に渡して body を差し替える', async () => {
    const { payload, codec, deps } = createDeps();
    payload.findByID.mockResolvedValue(newsDoc());
    payload.update.mockResolvedValue(newsDoc());

    const result = await createNewsToolHandlers(deps).updateNews({ id: 5, bodyMarkdown: '# 新本文' });

    expect(result.isError).toBeUndefined();
    expect(codec.toLexical).toHaveBeenCalledWith('# 新本文');
    expect(payload.update).toHaveBeenCalledWith(expect.objectContaining({ data: { body: paragraphBody() } }));
  });

  it('既存本文に MCP 非対応 block があれば bodyMarkdown での上書きを reject する', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(newsDoc({ body: blockBody() }));

    const result = await createNewsToolHandlers(deps).updateNews({ id: 5, bodyMarkdown: '# 新本文' });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('このお知らせ');
    expect(payload.update).not.toHaveBeenCalled();
  });

  it('publishedAt の形式・実在性が違えば reject し、update しない', async () => {
    const { payload, deps } = createDeps();
    const handlers = createNewsToolHandlers(deps);

    const badFormat = await handlers.updateNews({ id: 5, publishedAt: '来月' });
    const notReal = await handlers.updateNews({ id: 5, publishedAt: '2026-02-30' });

    expect(badFormat.isError).toBe(true);
    expect(badFormat.content[0]?.text ?? '').toContain('YYYY-MM-DD');
    expect(notReal.isError).toBe(true);
    expect(payload.update).not.toHaveBeenCalled();
  });

  it('他で使用中の slug への変更は reject する', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(newsDoc());
    payload.find.mockResolvedValue({ docs: [newsDoc({ id: 9, slug: 'taken' })] });

    const result = await createNewsToolHandlers(deps).updateNews({ id: 5, slug: 'taken' });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('taken');
    expect(payload.update).not.toHaveBeenCalled();
  });

  it('存在しない id は reject する', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(null);

    const result = await createNewsToolHandlers(deps).updateNews({ id: 999, title: 'x' });

    expect(result.isError).toBe(true);
    expect(payload.update).not.toHaveBeenCalled();
  });
});

describe('publishNews', () => {
  // draft-promotion: bare `_status` だけの update は未公開 draft 編集を失う。
  it('最新 draft の全フィールドを published で再送し、/news/<slug> の url を返す', async () => {
    const { payload, deps } = createDeps();
    const draft = newsDoc({ _status: 'draft', pinned: true, url: 'https://example.com', body: paragraphBody() });
    payload.findByID.mockResolvedValue(draft);
    payload.update.mockResolvedValue({ ...draft, _status: 'published' });

    const result = await createNewsToolHandlers(deps).publishNews({ id: 5 });

    expect(result.isError).toBeUndefined();
    expect(payload.update).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'news',
        id: 5,
        data: {
          title: 'hello',
          slug: 'hello-news',
          category: 'notification',
          publishedAt: '2026-09-01T00:00:00.000Z',
          pinned: true,
          url: 'https://example.com',
          body: paragraphBody(),
          _status: 'published',
        },
        overrideAccess: false,
        user,
      }),
    );
    expect(parseText(result.content[0]?.text)).toEqual(expect.objectContaining({ id: 5, status: 'published', url: `${WEB_ORIGIN}/news/hello-news` }));
  });

  it('存在しない id は reject し、update しない', async () => {
    const { payload, deps } = createDeps();
    payload.findByID.mockResolvedValue(null);

    const result = await createNewsToolHandlers(deps).publishNews({ id: 999 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? '').toContain('list_news');
    expect(payload.update).not.toHaveBeenCalled();
  });
});

describe('news collection', () => {
  // 公開時のサイト反映(purge)は collection の createPublishedPurgeHooks 経由。
  it('afterChange / afterDelete の purge hooks を持つ', () => {
    expect(News.hooks.afterChange).toHaveLength(1);
    expect(News.hooks.afterDelete).toHaveLength(1);
  });

  it('NEWS_CATEGORY_OPTIONS は collection の category options と 1:1 で一致する', () => {
    const field = News.fields.find((f) => 'name' in f && f.name === 'category');
    if (field === undefined || !('options' in field)) throw new Error('news.ts に category select が無い');

    expect(field.options.map((option) => (typeof option === 'string' ? option : option.value))).toEqual([...NEWS_CATEGORY_OPTIONS]);
  });
});

describe('createNews', () => {
  const baseInput = { title: '新しいお知らせ', slug: 'new-news', category: 'notification' as const, publishedAt: '2026-09-01' };

  it('draft として作成し、id / slug / adminURL / publish_news の hint を返す', async () => {
    const { payload, codec, deps } = createDeps();
    payload.create.mockResolvedValue(newsDoc({ slug: 'new-news', _status: 'draft' }));

    const result = await createNewsToolHandlers(deps).createNews({ ...baseInput, url: 'https://example.com' });

    expect(result.isError).toBeUndefined();
    expect(payload.create).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: 'news',
        draft: true,
        overrideAccess: false,
        user,
        data: expect.objectContaining({ title: '新しいお知らせ', slug: 'new-news', category: 'notification', publishedAt: '2026-09-01', pinned: false, url: 'https://example.com', _status: 'draft' }),
      }),
    );
    expect(codec.toLexical).not.toHaveBeenCalled();
    expect(payload.create.mock.calls[0]?.[0].data).not.toHaveProperty('body');
    const body = parseText(result.content[0]?.text);
    expect(body).toEqual(expect.objectContaining({ id: 5, slug: 'new-news', status: 'draft', adminURL: `${CMS_ORIGIN}/collections/news/5` }));
    expect(body['note']).toContain('publish_news');
  });

  it('bodyMarkdown があれば codec に渡して body を保存し、空文字なら本文なし', async () => {
    const { payload, codec, deps } = createDeps();
    payload.create.mockResolvedValue(newsDoc({ _status: 'draft' }));
    const handlers = createNewsToolHandlers(deps);

    await handlers.createNews({ ...baseInput, bodyMarkdown: '本文' });
    expect(codec.toLexical).toHaveBeenCalledTimes(1);
    expect(payload.create.mock.calls[0]?.[0].data).toHaveProperty('body');

    await handlers.createNews({ ...baseInput, bodyMarkdown: '' });
    expect(codec.toLexical).toHaveBeenCalledTimes(1);
    expect(payload.create.mock.calls[1]?.[0].data).not.toHaveProperty('body');
  });

  it('slug が既に使われていたら recovery hint で reject し create しない', async () => {
    const { payload, deps } = createDeps();
    payload.find.mockResolvedValue({ docs: [{ id: 9 }] });

    const result = await createNewsToolHandlers(deps).createNews(baseInput);

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('new-news');
    expect(payload.create).not.toHaveBeenCalled();
  });

  it.each(['2026/09/01', '2026-02-30'])('不正な publishedAt(%s)は reject し create しない', async (publishedAt) => {
    const { payload, deps } = createDeps();

    const result = await createNewsToolHandlers(deps).createNews({ ...baseInput, publishedAt });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('publishedAt');
    expect(payload.create).not.toHaveBeenCalled();
  });
});

describe('registerNewsTools', () => {
  it('5 ツールを登録し、update_news の category スキーマは options のみ受理する', () => {
    const { deps } = createDeps();
    const schemas: Record<string, Record<string, z.ZodTypeAny> | undefined> = {};
    const server = {
      registerTool: (name: string, config: { inputSchema?: Record<string, z.ZodTypeAny> }) => {
        schemas[name] = config.inputSchema;
      },
    } as unknown as McpServer;

    registerNewsTools(server, deps);

    expect(Object.keys(schemas)).toEqual(['list_news', 'get_news', 'create_news', 'update_news', 'publish_news']);
    const createSchemas = schemas['create_news'];
    expect(createSchemas?.['slug']?.safeParse('Bad_Slug').success).toBe(false);
    expect(createSchemas?.['slug']?.safeParse('good-slug').success).toBe(true);
    expect(createSchemas?.['category']?.safeParse('unknown').success).toBe(false);
    expect(createSchemas?.['category']?.safeParse('dj').success).toBe(true);
    const category = schemas['update_news']?.['category'];
    if (category === undefined) throw new Error('category スキーマが捕まえられなかった');
    for (const value of NEWS_CATEGORY_OPTIONS) expect(category.safeParse(value).success).toBe(true);
    expect(category.safeParse('unknown').success).toBe(false);
  });
});
