import { err as errResult, errAsync, fromPromise, ok as okResult, okAsync } from 'neverthrow';
import { z } from 'zod';

import { dayjs } from '@utils/dayjs';
import { createValidator } from '@utils/run-validators';

import { InvalidInputError, NewsNotFoundError, PayloadOperationError } from '../../errors';
import { BODY_MARKDOWN_HELP, buildBodyPatch, createBodyPipeline } from '../shared/body-pipeline';
import { requireSlugAvailable } from '../shared/require-slug-available';
import { ok, toToolError } from '../shared/tool-result';

import type { McpToolError } from '../../errors';
import type { MarkdownCodec } from '../../markdown';
import type { ToolResult } from '../shared/tool-result';
import type { Validator } from '@utils/run-validators';
import type { McpServer } from '@modelcontextprotocol/server';
import type { News, User } from '@payload-types';
import type { ResultAsync } from 'neverthrow';
import type { Payload, Where } from 'payload';

export type NewsBody = NonNullable<News['body']>;

export type NewsToolDeps = {
  payload: Payload;
  user: User;
  codec: MarkdownCodec<NewsBody>;
  // public site(apps/web)の origin(WEB_ORIGIN)。公開 URL と本文リンクの newTab 判定に使う。
  webOrigin: string;
  // この cms の origin(CMS_ORIGIN)。admin URL に使う。
  cmsOrigin: string;
};

type NewsStatus = 'draft' | 'published' | 'all';

// 正準値は collection の select options(news.test.ts で同期を検証)。
export const NEWS_CATEGORY_OPTIONS = ['notification', 'support', 'talk', 'dj', 'vj', 'work', 'flyer'] as const;

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const NEWS_UNEDITABLE_WORDING = { subject: 'このお知らせ', otherFields: 'title/category 等' };

const CATEGORY_HELP = `カテゴリ。${NEWS_CATEGORY_OPTIONS.join(' / ')}`;
const URL_HELP = '外部リンク。設定すると年表などのリンク先が詳細ページではなくこの URL になる';

// write path は strict(.claude/rules/mcp-write-strict.md)。works と同じ日付 validator 合成。
const requireDayFormat: Validator<string, McpToolError> = {
  run: (value) => (DAY_PATTERN.test(value) ? okResult(value) : errResult(new InvalidInputError(`publishedAt は YYYY-MM-DD 形式で指定してください。受け取った値: "${value}"`))),
};

const requireRealDay: Validator<string, McpToolError> = {
  run: (value) => (dayjs(value, 'YYYY-MM-DD', true).isValid() ? okResult(value) : errResult(new InvalidInputError(`publishedAt が存在しない日付です。受け取った値: "${value}"`))),
};

const validateDate = createValidator([requireDayFormat, requireRealDay]);

const parseDateIfProvided = (value: string | undefined): ResultAsync<string | undefined, McpToolError> =>
  value === undefined ? okAsync(undefined) : validateDate(value).asyncAndThen((valid) => okAsync(valid));

// read は write が受け付ける正準形(YYYY-MM-DD, JST 暦日)に正規化する(read-normalize / write-strict)。
const toSummary = (doc: News) => ({
  id: doc.id,
  slug: doc.slug,
  title: doc.title,
  category: doc.category,
  publishedAt: dayjs(doc.publishedAt).tz('Asia/Tokyo').format('YYYY-MM-DD'),
  pinned: doc.pinned ?? false,
  url: doc.url ?? null,
  status: doc._status ?? 'draft',
});

const adminURLOf = (cmsOrigin: string, id: number): string => new URL(`/collections/news/${id}`, cmsOrigin).href;

const resolveStatusWhere = (status: NewsStatus): Where | undefined => {
  switch (status) {
    case 'all':
      return undefined;
    case 'draft':
      return { _status: { equals: 'draft' } };
    case 'published':
      return { _status: { equals: 'published' } };
    default: {
      const _exhaustive: never = status;
      throw new Error(`unhandled news status: ${`${_exhaustive}`}`);
    }
  }
};

type NewsQuery = { kind: 'id'; id: number } | { kind: 'slug'; slug: string };

const parseNewsQuery = (input: { id?: number; slug?: string }): ResultAsync<NewsQuery, McpToolError> => {
  if (input.id !== undefined) return okAsync({ kind: 'id', id: input.id });
  if (input.slug !== undefined) return okAsync({ kind: 'slug', slug: input.slug });

  return errAsync(new InvalidInputError('id か slug のどちらかを指定してください。'));
};

export const createNewsToolHandlers = (deps: NewsToolDeps) => {
  const { payload, user, codec, webOrigin, cmsOrigin } = deps;

  const { prepareBody, resolveNextBody, buildBodyPayload } = createBodyPipeline<NewsBody>({ payload, user, codec, siteBaseUrl: webOrigin, wording: NEWS_UNEDITABLE_WORDING });

  // depth: 0 で読む(populate すると upload node が生 URL で書き出される)。
  const findNews = (query: NewsQuery): ResultAsync<News | null, McpToolError> => {
    switch (query.kind) {
      case 'id':
        return fromPromise(
          payload.findByID({ collection: 'news', id: query.id, draft: true, disableErrors: true, overrideAccess: false, user, depth: 0 }),
          (cause) => new PayloadOperationError('お知らせの取得に失敗しました', { cause }),
        );
      case 'slug':
        return fromPromise(
          payload.find({ collection: 'news', draft: true, where: { slug: { equals: query.slug } }, limit: 1, overrideAccess: false, user, depth: 0 }),
          (cause) => new PayloadOperationError('お知らせの取得に失敗しました', { cause }),
        ).map(({ docs }) => docs[0] ?? null);
      default: {
        const _exhaustive: never = query;
        throw new Error(`unhandled news query: ${JSON.stringify(_exhaustive)}`);
      }
    }
  };

  const requireNews = (doc: News | null): ResultAsync<News, McpToolError> =>
    doc === null ? errAsync(new NewsNotFoundError('お知らせが見つかりません。list_news で id / slug を確認してください。')) : okAsync(doc);

  // slug を変更するときだけ重複を確認する(同値への「変更」は自分自身と衝突するので除外)。
  const requireSlugChangeAvailable = (slug: string | undefined, current: News): ResultAsync<void, McpToolError> =>
    slug === undefined || slug === current.slug ? okAsync(undefined) : requireSlugAvailable(payload, 'news', slug, 'update_news');

  // create 系: bodyMarkdown 省略・空なら本文なし(codec を呼ばない)、あれば prepareBody。
  const prepareBodyIfProvided = (bodyMarkdown: string | undefined): ResultAsync<NewsBody | undefined, McpToolError> =>
    bodyMarkdown === undefined || bodyMarkdown === '' ? okAsync(undefined) : prepareBody(bodyMarkdown);

  const buildGetNewsPayload = (doc: News) => buildBodyPayload(doc.body ?? undefined).map((bodyPayload) => ({ ...toSummary(doc), adminURL: adminURLOf(cmsOrigin, doc.id), ...bodyPayload }));

  return {
    listNews: (input: { status?: NewsStatus; limit?: number }): Promise<ToolResult> =>
      fromPromise(
        payload.find({
          collection: 'news',
          draft: true,
          where: resolveStatusWhere(input.status ?? 'all'),
          limit: input.limit ?? 0,
          sort: '-publishedAt',
          overrideAccess: false,
          user,
          depth: 0,
        }),
        (cause) => new PayloadOperationError('お知らせ一覧の取得に失敗しました', { cause }),
      )
        .map(({ docs }) => docs.map(toSummary))
        .match(ok, toToolError),

    getNews: (input: { id?: number; slug?: string }): Promise<ToolResult> => parseNewsQuery(input).andThen(findNews).andThen(requireNews).andThen(buildGetNewsPayload).match(ok, toToolError),

    createNews: (input: { title: string; slug: string; category: News['category']; publishedAt: string; pinned?: boolean; url?: string; bodyMarkdown?: string }): Promise<ToolResult> =>
      // 副作用(media alt 同期)を伴う本文処理は失敗しうる検証の最後に置く(works の createWork と同じ)。
      validateDate(input.publishedAt)
        .asyncAndThen(() => requireSlugAvailable(payload, 'news', input.slug, 'update_news'))
        .andThen(() => prepareBodyIfProvided(input.bodyMarkdown))
        .andThen((body) =>
          fromPromise(
            payload.create({
              collection: 'news',
              draft: true,
              data: {
                title: input.title,
                slug: input.slug,
                category: input.category,
                publishedAt: input.publishedAt,
                pinned: input.pinned ?? false,
                url: input.url,
                ...(body === undefined ? {} : { body }),
                _status: 'draft',
              },
              overrideAccess: false,
              user,
            }),
            (cause) => new PayloadOperationError('お知らせの作成に失敗しました', { cause }),
          ),
        )
        .map((created) => ({
          id: created.id,
          slug: created.slug,
          status: 'draft',
          adminURL: adminURLOf(cmsOrigin, created.id),
          note: 'draft として作成済み。公開反映には publish_news が必要。',
        }))
        .match(ok, toToolError),

    updateNews: (input: {
      id: number;
      title?: string;
      slug?: string;
      category?: News['category'];
      publishedAt?: string;
      pinned?: boolean;
      url?: string | null;
      bodyMarkdown?: string;
    }): Promise<ToolResult> =>
      parseDateIfProvided(input.publishedAt)
        .andThen(() => findNews({ kind: 'id', id: input.id }))
        .andThen(requireNews)
        .andThen((current) => requireSlugChangeAvailable(input.slug, current).map(() => current))
        // 副作用(media alt 同期)を伴う本文処理は失敗しうる検証の最後に置く。
        .andThen((current) => resolveNextBody(input.bodyMarkdown, current.body ?? undefined))
        .andThen((nextBody) =>
          fromPromise(
            payload.update({
              collection: 'news',
              id: input.id,
              draft: true,
              // 指定フィールドだけ送る(undefined = 変更なし、url の null = 外す)。
              data: {
                ...(input.title === undefined ? {} : { title: input.title }),
                ...(input.slug === undefined ? {} : { slug: input.slug }),
                ...(input.category === undefined ? {} : { category: input.category }),
                ...(input.publishedAt === undefined ? {} : { publishedAt: input.publishedAt }),
                ...(input.pinned === undefined ? {} : { pinned: input.pinned }),
                ...(input.url === undefined ? {} : { url: input.url }),
                ...buildBodyPatch(nextBody),
              },
              overrideAccess: false,
              user,
            }),
            (cause) => new PayloadOperationError('お知らせの更新に失敗しました', { cause }),
          ),
        )
        .map((updated) => ({
          id: updated.id,
          slug: updated.slug,
          status: 'draft version saved',
          adminURL: adminURLOf(cmsOrigin, updated.id),
          note: '変更は draft version として保存済み。公開反映には publish_news が必要。',
        }))
        .match(ok, toToolError),

    publishNews: (input: { id: number }): Promise<ToolResult> =>
      findNews({ kind: 'id', id: input.id })
        .andThen(requireNews)
        // draft-promotion: bare `_status` だけの update は未公開 draft 編集を失うので、
        // 最新 draft の全フィールドを published 付きで再送する(works と同じ)。
        // 公開のサイト反映(purge)は collection の createPublishedPurgeHooks が行う。
        .andThen((current) =>
          fromPromise(
            payload.update({
              collection: 'news',
              id: input.id,
              data: {
                title: current.title,
                slug: current.slug,
                category: current.category,
                publishedAt: current.publishedAt,
                pinned: current.pinned,
                url: current.url,
                body: current.body,
                _status: 'published',
              },
              overrideAccess: false,
              user,
            }),
            (cause) => new PayloadOperationError('お知らせの公開に失敗しました', { cause }),
          ),
        )
        .map((published) => ({
          id: published.id,
          slug: published.slug,
          title: published.title,
          status: published._status,
          url: new URL(`/news/${published.slug}`, webOrigin).href,
        }))
        .match(ok, toToolError),
  };
};

export const registerNewsTools = (server: McpServer, deps: NewsToolDeps): void => {
  const handlers = createNewsToolHandlers(deps);

  server.registerTool(
    'list_news',
    {
      title: 'news 一覧',
      description:
        'お知らせ(news)を一覧する(publishedAt 降順、draft 含む)。id / slug / title / category / publishedAt / pinned / url / 公開状態を返す。get_news・update_news・publish_news に渡す id はここで確認する。',
      inputSchema: {
        status: z.enum(['draft', 'published', 'all']).optional().describe('既定は all'),
        limit: z.number().int().positive().optional().describe('既定は無制限'),
      },
      annotations: { readOnlyHint: true },
    },
    handlers.listNews,
  );

  server.registerTool(
    'get_news',
    {
      title: 'news 取得',
      description: 'お知らせ 1 件を取得し、本文を Markdown で返す。本文未設定なら bodyMarkdown は空文字。MCP 非対応 block を含む場合は bodyEditable: false と warning を返す。',
      inputSchema: {
        id: z.number().int().optional(),
        slug: z.string().optional(),
      },
      annotations: { readOnlyHint: true },
    },
    handlers.getNews,
  );

  server.registerTool(
    'create_news',
    {
      title: 'news 作成(draft)',
      description: 'お知らせを必ず draft として作成する(公開は publish_news のみ)。bodyMarkdown は省略・空文字なら本文なし。本文の画像・block 構文は bodyMarkdown フィールドの説明を参照。',
      inputSchema: {
        title: z.string().min(1),
        slug: z.string().regex(SLUG_PATTERN, '小文字英数字とハイフンのみ(先頭・末尾・連続ハイフン不可)'),
        category: z.enum(NEWS_CATEGORY_OPTIONS).describe(CATEGORY_HELP),
        publishedAt: z.string().describe('公開日。YYYY-MM-DD(JST 暦日)'),
        pinned: z.boolean().optional().describe('news の先頭に固定表示するか。既定は false'),
        url: z.string().url().optional().describe(URL_HELP),
        bodyMarkdown: z.string().optional().describe(BODY_MARKDOWN_HELP),
      },
      annotations: { destructiveHint: false },
    },
    handlers.createNews,
  );

  server.registerTool(
    'update_news',
    {
      title: 'news 更新(draft 保存)',
      description: '指定フィールドのみ部分更新し draft version として保存する。bodyMarkdown 省略時は本文に触らない。公開反映は publish_news を呼ぶこと。',
      inputSchema: {
        id: z.number().int(),
        title: z.string().min(1).optional(),
        slug: z.string().regex(SLUG_PATTERN, '小文字英数字とハイフンのみ(先頭・末尾・連続ハイフン不可)').optional(),
        category: z.enum(NEWS_CATEGORY_OPTIONS).optional().describe(CATEGORY_HELP),
        publishedAt: z.string().optional().describe('公開日。YYYY-MM-DD'),
        pinned: z.boolean().optional().describe('news の先頭に固定表示するか'),
        url: z.string().url().nullable().optional().describe(`${URL_HELP}。省略すると変更なし。null を渡すと外部リンクを外す`),
        bodyMarkdown: z.string().min(1).optional().describe(BODY_MARKDOWN_HELP),
      },
      annotations: { destructiveHint: false },
    },
    handlers.updateNews,
  );

  server.registerTool(
    'publish_news',
    {
      title: 'news 公開',
      description: 'お知らせを公開する(サイトに即反映される唯一の操作)。最新 draft の内容がそのまま公開され、web のキャッシュも purge される。実行前にユーザーの明示的な意思を確認すること。',
      inputSchema: { id: z.number().int() },
      annotations: { destructiveHint: true, idempotentHint: true },
    },
    handlers.publishNews,
  );
};
