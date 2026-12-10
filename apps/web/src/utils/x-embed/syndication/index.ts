import { ResultAsync, err, errAsync, ok, okAsync } from 'neverthrow';
import { z } from 'zod';

import type { Result } from 'neverthrow';

// X の公開 syndication エンドポイント(cdn.syndication.twimg.com/tweet-result)から、
// 埋め込みの予約高さ(@utils/x-embed/reserve)を見積もるのに要る部分だけを取ってくる。
// 非公開・非文書化のエンドポイントなので、どの失敗(到達不能 / タイムアウト / 非 200 /
// 壊れた JSON / 想定外の形 / 削除・非公開ポストの tombstone)も値として返す。
// 呼び出し側は失敗なら予約なし(従来の 16rem)で描く。

export const X_SYNDICATION_ENDPOINT = 'https://cdn.syndication.twimg.com/tweet-result';

// SSR の応答を待たせる上限。ヒットすればエッジキャッシュから数 ms で返る。
const DEFAULT_TIMEOUT_MS = 1500;

// 成功は 1 日エッジにキャッシュする(ポストの本文・メディアはほぼ変わらない)。
// cacheTtl だと 429 / 5xx などの一過性の失敗まで 1 日固定されるので、status ごとに指定し
// 200 番台以外はキャッシュしない(負の値 = キャッシュしない。Workers の cf 要求プロパティ)。
const CACHE_TTL_BY_STATUS = { '200-299': 86400, '300-599': -1 } as const satisfies Record<string, number>;

const indicesSchema = z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]);

const mediaSchema = z.object({
  type: z.string(),
  original_info: z.object({ width: z.number().positive(), height: z.number().positive() }),
});

const entitiesSchema = z.object({
  urls: z.array(z.object({ indices: indicesSchema, display_url: z.string() })).optional(),
  media: z.array(z.object({ indices: indicesSchema })).optional(),
});

// 高さに効くフィールドだけ。card(リンクカード / 投票)・返信・編集・長文(note_tweet)は
// 中身を使わず有無だけを見る(見積もりが未較正の形として弾くため)。
const postFieldsSchema = z.object({
  text: z.string(),
  display_text_range: indicesSchema,
  entities: entitiesSchema.optional(),
  mediaDetails: z.array(mediaSchema).optional(),
  card: z.unknown().optional(),
  note_tweet: z.unknown().optional(),
  in_reply_to_status_id_str: z.string().optional(),
  isEdited: z.boolean().optional(),
});

// 引用されたポストは __typename を持たない(トップレベルだけが 'Tweet')。
const postSchema = postFieldsSchema.extend({ quoted_tweet: postFieldsSchema.optional() });

const typenameSchema = z.object({ __typename: z.string() });

export type XSyndicationPostFields = z.infer<typeof postFieldsSchema>;

export type XSyndicationPost = z.infer<typeof postSchema>;

export type XSyndicationFailure =
  | { kind: 'unreachable'; cause: unknown }
  | { kind: 'status'; status: number }
  | { kind: 'invalid_json' }
  | { kind: 'tombstone'; typename: string }
  | { kind: 'invalid_document' };

/**
 * A failure that may be gone on the next request (network / timeout, rate limit, 5xx), as
 * opposed to a stable answer about the post (deleted / protected, 404 and other 4xx, a
 * shape we cannot parse). A page rendered on a transient failure should not be cached long.
 */
export const isTransientXSyndicationFailure = (failure: XSyndicationFailure): boolean => {
  switch (failure.kind) {
    case 'unreachable':
      return true;
    case 'status':
      return failure.status === 429 || failure.status >= 500;
    case 'invalid_json':
    case 'tombstone':
    case 'invalid_document':
      return false;
  }
};

export type XSyndicationDeps = {
  fetch?: typeof fetch;
  timeoutMS?: number;
};

// react-tweet と同じトークン算出(エンドポイントは token が無いと 400 を返す)。
// statusID は 19 桁まであり倍精度に収まらないが、トークンは丸めた値から作るのが正。
export const xSyndicationTokenOf = (statusID: string): string => ((parseFloat(statusID) / 1e15) * Math.PI).toString(6 ** 2).replace(/(0+|\.)/g, '');

export const xSyndicationURLOf = (statusID: string): string => {
  const url = new URL(X_SYNDICATION_ENDPOINT);
  url.searchParams.set('id', statusID);
  url.searchParams.set('token', xSyndicationTokenOf(statusID));
  url.searchParams.set('lang', 'ja');

  return `${url}`;
};

// 読まない本文を手放す。ストリームがすでにエラー状態なら cancel() は reject するが、
// 失敗の種類(status)は変わらないので握りつぶす(ここから throw させると SSR ごと落ちる)。
const discard = (response: Response): ResultAsync<void, never> => ResultAsync.fromPromise(Promise.resolve(response.body?.cancel()), () => undefined).orElse(() => okAsync(undefined));

const readJSON = (response: Response): ResultAsync<unknown, XSyndicationFailure> => {
  if (!response.ok) {
    return discard(response).andThen(() => errAsync<never, XSyndicationFailure>({ kind: 'status', status: response.status }));
  }

  return ResultAsync.fromPromise<unknown, XSyndicationFailure>(response.json(), () => ({ kind: 'invalid_json' }));
};

/** The subset of a syndication document the reserve estimator reads, or why there is none. */
export const parseXSyndicationPost = (value: unknown): Result<XSyndicationPost, XSyndicationFailure> => {
  const typename = typenameSchema.safeParse(value);
  if (!typename.success) return err({ kind: 'invalid_document' });
  if (typename.data.__typename !== 'Tweet') return err({ kind: 'tombstone', typename: typename.data.__typename });
  const post = postSchema.safeParse(value);
  if (!post.success) return err({ kind: 'invalid_document' });

  return ok(post.data);
};

/**
 * Fetches a post's public syndication data (edge-cached for a day on Workers). `fetch`
 * is injectable so tests never reach the network; it is resolved per call, so a
 * `vi.stubGlobal('fetch', …)` applies too.
 */
export const fetchXPostSyndication = (statusID: string, deps: XSyndicationDeps = {}): ResultAsync<XSyndicationPost, XSyndicationFailure> => {
  const fetcher = deps.fetch ?? fetch;
  const init = {
    // Workers' fetch sends no User-Agent; without one the endpoint answers every edge
    // cache miss with an empty 400 (measured 2026-12-10). A generic one is enough.
    headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0 (compatible)' },
    signal: AbortSignal.timeout(deps.timeoutMS ?? DEFAULT_TIMEOUT_MS),
    cf: { cacheEverything: true, cacheTtlByStatus: CACHE_TTL_BY_STATUS },
  } satisfies RequestInit;

  return ResultAsync.fromPromise<Response, XSyndicationFailure>(fetcher(xSyndicationURLOf(statusID), init), (cause) => ({ kind: 'unreachable', cause }))
    .andThen(readJSON)
    .andThen(parseXSyndicationPost);
};
