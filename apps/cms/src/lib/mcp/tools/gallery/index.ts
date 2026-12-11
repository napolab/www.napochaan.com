import { errAsync, fromPromise, okAsync } from 'neverthrow';
import { z } from 'zod';

import { GalleryNotFoundError, InvalidInputError, PayloadOperationError } from '../../errors';
import { verifyMediaExistsOrFail } from '../shared/body-pipeline';
import { ok, toToolError } from '../shared/tool-result';

import type { McpToolError } from '../../errors';
import type { VerifyMediaExists } from '../shared/body-pipeline';
import type { ToolResult } from '../shared/tool-result';
import type { McpServer } from '@modelcontextprotocol/server';
import type { Gallery, Media, User } from '@payload-types';
import type { ResultAsync } from 'neverthrow';
import type { Payload } from 'payload';

// gallery は richText を持たないフラットな collection(画像 + caption/alt)。
// logs と同じく deps は payload と user だけ。
export type GalleryToolDeps = {
  payload: Payload;
  user: User;
};

type GalleryStatus = 'draft' | 'published' | 'all';

// web のホーム(apps/web の gallery-section の AREAS.length)が見せる枠数。
// 「ホーム掲載」は _order 昇順の PUBLISHED 先頭 N 件。
const HOME_TOP_SLOTS = 6;

const toImageID = (image: Gallery['image'] | null | undefined): number | undefined => {
  if (image === null || image === undefined) return undefined;
  return typeof image === 'number' ? image : image.id;
};

const toImageInfo = (image: Gallery['image'] | null | undefined) => {
  if (image === null || image === undefined || typeof image === 'number') return undefined;
  const media: Media = image;
  return { id: media.id, url: media.url ?? null, alt: media.alt, width: media.width ?? null, height: media.height ?? null };
};

const toStatus = (doc: Gallery): 'draft' | 'published' => (doc._status === 'published' ? 'published' : 'draft');

// _order 昇順に並んだ「全件」から、各 doc の position(1-based)と homeTop を付ける。
// homeTop はホームが published しか表示しないため、published だけの並びで先頭 6 件かで決める
// (draft は枠を消費しない)。status フィルタ前の全件で計算すること。
const toSummaries = (docs: Gallery[]) => {
  const homeTopIDs = new Set(
    docs
      .filter((doc) => toStatus(doc) === 'published')
      .slice(0, HOME_TOP_SLOTS)
      .map((doc) => doc.id),
  );

  return docs.map((doc, index) => ({
    id: doc.id,
    position: index + 1,
    caption: doc.caption ?? null,
    alt: doc.alt ?? null,
    imageMediaID: toImageID(doc.image) ?? null,
    status: toStatus(doc),
    homeTop: homeTopIDs.has(doc.id),
  }));
};

type GallerySummary = ReturnType<typeof toSummaries>[number];

const matchesStatus = (status: GalleryStatus, summary: GallerySummary): boolean => status === 'all' || summary.status === status;

// 作成・更新・公開・削除の応答用。順序は list 全件を引き直さないと分からないため position / homeTop は含めない。
const toDocSummary = (doc: Gallery) => ({
  id: doc.id,
  caption: doc.caption ?? null,
  alt: doc.alt ?? null,
  imageMediaID: toImageID(doc.image) ?? null,
  status: toStatus(doc),
});

export const createGalleryToolHandlers = (deps: GalleryToolDeps) => {
  const { payload, user } = deps;

  const verifyMediaExists: VerifyMediaExists = (id) =>
    fromPromise(payload.findByID({ collection: 'media', id, disableErrors: true, overrideAccess: false, user }), (cause) => new PayloadOperationError('media 取得に失敗しました', { cause })).map(
      (media) => media !== null,
    );

  const verifyImage = (imageMediaID: number): ResultAsync<void, McpToolError> =>
    verifyMediaExistsOrFail(verifyMediaExists, imageMediaID, `imageMediaID=${imageMediaID} の media が存在しません。upload_media で画像を登録し、返ってきた id を使ってください。`);

  const verifyImageIfProvided = (imageMediaID: number | undefined): ResultAsync<void, McpToolError> => (imageMediaID === undefined ? okAsync(undefined) : verifyImage(imageMediaID));

  const findGallery = (id: number, depth: 0 | 1): ResultAsync<Gallery | null, McpToolError> =>
    fromPromise(
      payload.findByID({ collection: 'gallery', id, draft: true, disableErrors: true, overrideAccess: false, user, depth }),
      (cause) => new PayloadOperationError('gallery の取得に失敗しました', { cause }),
    );

  const requireGallery = (doc: Gallery | null): ResultAsync<Gallery, McpToolError> =>
    doc === null ? errAsync(new GalleryNotFoundError('gallery が見つかりません。list_gallery で id を確認してください。')) : okAsync(doc);

  // draft の空 autosave など image が無い doc は公開できない。
  const requireImageID = (doc: Gallery): ResultAsync<number, McpToolError> => {
    const imageID = toImageID(doc.image);
    return imageID === undefined
      ? errAsync(
          new InvalidInputError(`gallery id=${doc.id} は画像が未設定のため公開できません。update_gallery の imageMediaID に upload_media の id を指定してから publish_gallery を呼んでください。`),
        )
      : okAsync(imageID);
  };

  return {
    listGallery: (input: { status?: GalleryStatus; limit?: number }): Promise<ToolResult> =>
      fromPromise(
        // sort は _order(実際の表示順)。position / homeTop は全件の並びが必要なので
        // status / limit は Payload に渡さず、計算後にここで絞る。
        payload.find({ collection: 'gallery', draft: true, sort: '_order', limit: 0, overrideAccess: false, user, depth: 0 }),
        (cause) => new PayloadOperationError('gallery 一覧の取得に失敗しました', { cause }),
      )
        .map(({ docs }) => toSummaries(docs).filter((summary) => matchesStatus(input.status ?? 'all', summary)))
        .map((summaries) => (input.limit === undefined ? summaries : summaries.slice(0, input.limit)))
        .match(ok, toToolError),

    getGallery: (input: { id: number }): Promise<ToolResult> =>
      findGallery(input.id, 1)
        .andThen(requireGallery)
        .andThen((doc) =>
          // position / homeTop は全件の並びから引く。
          fromPromise(
            payload.find({ collection: 'gallery', draft: true, sort: '_order', limit: 0, overrideAccess: false, user, depth: 0 }),
            (cause) => new PayloadOperationError('gallery 一覧の取得に失敗しました', { cause }),
          ).map(({ docs }) => {
            const summary = toSummaries(docs).find((item) => item.id === doc.id);
            return { ...(summary ?? { ...toDocSummary(doc), position: null, homeTop: false }), image: toImageInfo(doc.image) ?? null };
          }),
        )
        .match(ok, toToolError),

    createGallery: (input: { imageMediaID: number; caption?: string; alt?: string }): Promise<ToolResult> =>
      verifyImage(input.imageMediaID)
        .andThen(() =>
          fromPromise(
            payload.create({
              collection: 'gallery',
              draft: true,
              // _order は渡さない。orderable: true の beforeChange hook(payload の
              // config/orderable)は data._order も originalDoc._order も無いとき、
              // 既存の最大 _order を引いて generateKeyBetween(last, null) を入れる = 末尾に追加される
              // (先頭 6 枠 = ホームには入らない)。順序変更は admin のドラッグで行う。
              data: {
                image: input.imageMediaID,
                ...(input.caption === undefined ? {} : { caption: input.caption }),
                ...(input.alt === undefined ? {} : { alt: input.alt }),
                _status: 'draft',
              },
              overrideAccess: false,
              user,
            }),
            (cause) => new PayloadOperationError('gallery の作成に失敗しました', { cause }),
          ),
        )
        .map((created) => ({ ...toDocSummary(created), note: 'draft として末尾(最後尾)に作成した。/gallery とホームに載せるには publish_gallery を呼ぶこと。表示順の変更は admin のドラッグで行う。' }))
        .match(ok, toToolError),

    updateGallery: (input: { id: number; imageMediaID?: number; caption?: string | null; alt?: string | null }): Promise<ToolResult> =>
      verifyImageIfProvided(input.imageMediaID)
        .andThen(() => findGallery(input.id, 0))
        .andThen(requireGallery)
        .andThen(() =>
          fromPromise(
            payload.update({
              collection: 'gallery',
              id: input.id,
              draft: true,
              // 指定されたフィールドだけを送る(undefined = 変更なし、null = クリア)。
              // _order は意図的に触らない(並べ替えツールは無い)。
              data: {
                ...(input.imageMediaID === undefined ? {} : { image: input.imageMediaID }),
                ...(input.caption === undefined ? {} : { caption: input.caption }),
                ...(input.alt === undefined ? {} : { alt: input.alt }),
              },
              overrideAccess: false,
              user,
            }),
            (cause) => new PayloadOperationError('gallery の更新に失敗しました', { cause }),
          ),
        )
        // バージョンの _status は公開済みでも 'draft' に見えるため、logs と同じく説明的な文言に上書きする。
        .map((updated) => ({ ...toDocSummary(updated), status: 'draft version saved', note: '変更は draft version として保存済み。公開への反映には publish_gallery が必要。' }))
        .match(ok, toToolError),

    publishGallery: (input: { id: number }): Promise<ToolResult> =>
      findGallery(input.id, 0)
        .andThen(requireGallery)
        .andThen((current) => requireImageID(current).map((imageID) => ({ current, imageID })))
        .andThen(({ current, imageID }) => verifyImage(imageID).map(() => ({ current, imageID })))
        // draft-promotion: bare `_status` だけの update は published 済み main 行へ浅くマージされ、
        // 未公開の draft 編集が失われる。最新 draft の全フィールドを published 付きで再送する(publishLog と同じ)。
        .andThen(({ current, imageID }) =>
          fromPromise(
            payload.update({
              collection: 'gallery',
              id: input.id,
              data: { image: imageID, caption: current.caption, alt: current.alt, _status: 'published' },
              overrideAccess: false,
              user,
            }),
            (cause) => new PayloadOperationError('gallery の公開に失敗しました', { cause }),
          ),
        )
        .map((published) => ({
          ...toDocSummary(published),
          note: '公開した。/gallery に反映される(ホームに出るのは published の _order 先頭 6 件のみ)。web のキャッシュは collection の afterChange hook が purge する。',
        }))
        .match(ok, toToolError),

    deleteGallery: (input: { id: number }): Promise<ToolResult> =>
      // 削除前に実物を引くのは ①存在しない id を回復ヒントで弾く ②何を消したかを応答に含める、の 2 つのため。
      // Payload の delete はバージョンごと消すハード削除で復元手段がない。
      findGallery(input.id, 0)
        .andThen(requireGallery)
        .andThen((doc) =>
          fromPromise(payload.delete({ collection: 'gallery', id: input.id, overrideAccess: false, user }), (cause) => new PayloadOperationError('gallery の削除に失敗しました', { cause })).map(
            () => doc,
          ),
        )
        .map((deleted) => ({ ...toDocSummary(deleted), note: '削除した。復元はできない。公開済みだった場合の web キャッシュは collection の afterDelete hook が purge する。' }))
        .match(ok, toToolError),
  };
};

export const registerGalleryTools = (server: McpServer, deps: GalleryToolDeps): void => {
  const handlers = createGalleryToolHandlers(deps);

  server.registerTool(
    'list_gallery',
    {
      title: 'gallery 一覧',
      description: [
        '/gallery に載る写真を表示順(_order)で一覧する。id / position(全件中の 1 始まりの順位)/ caption / alt / imageMediaID / status / homeTop を返す。',
        'homeTop は、ホームに出る枠(published のみの _order 先頭 6 件)に入っているか。ホームは published しか表示しないため、draft は枠を消費しない。',
        'status は最新バージョンの状態(公開済みに未公開の編集があると draft と出る)。status / limit で絞っても position / homeTop は全件基準のまま。',
        'update_gallery・publish_gallery・delete_gallery に渡す id はここで確認する。',
      ].join('\n'),
      inputSchema: {
        status: z.enum(['draft', 'published', 'all']).optional().describe('既定は all'),
        limit: z.number().int().positive().optional().describe('既定は無制限'),
      },
      annotations: { readOnlyHint: true },
    },
    handlers.listGallery,
  );

  server.registerTool(
    'get_gallery',
    {
      title: 'gallery 取得',
      description: 'gallery の 1 件を返す。list_gallery と同じ項目に加え、画像情報(media id / url / alt / width / height)を含む。',
      inputSchema: { id: z.number().int() },
      annotations: { readOnlyHint: true },
    },
    handlers.getGallery,
  );

  server.registerTool(
    'create_gallery',
    {
      title: 'gallery 作成(draft)',
      description:
        '写真を draft として表示順の末尾に追加する(先頭 6 枠 = ホームには入らない)。画像は事前に upload_media で登録した media id を指定する。/gallery に載せるには publish_gallery を続けて呼ぶこと。並べ替えは admin のドラッグで行う。',
      inputSchema: {
        imageMediaID: z.number().int().describe('upload_media で登録した media の id'),
        caption: z.string().optional().describe("'flyer / 05.23' のような短い表示ラベル"),
        alt: z.string().optional().describe('代替テキストの上書き。省略すると media 側の alt が使われる'),
      },
      annotations: { destructiveHint: false },
    },
    handlers.createGallery,
  );

  server.registerTool(
    'update_gallery',
    {
      title: 'gallery 更新(draft)',
      description: 'gallery を更新する。指定したフィールドだけが変わる(表示順は変更できない)。公開版への反映は publish_gallery を呼ぶこと。',
      inputSchema: {
        id: z.number().int(),
        imageMediaID: z.number().int().optional().describe('差し替える media の id(upload_media で登録したもの)'),
        caption: z.string().nullable().optional().describe('省略すると変更なし。null を渡すと消す'),
        alt: z.string().nullable().optional().describe('省略すると変更なし。null を渡すと消す(media 側の alt が使われる)'),
      },
      annotations: { destructiveHint: false },
    },
    handlers.updateGallery,
  );

  server.registerTool(
    'publish_gallery',
    {
      title: 'gallery 公開',
      description: 'gallery を公開して /gallery に載せる。最新 draft の内容がそのまま公開される。ホームに出るのは published の表示順先頭 6 件のみ。画像が無い・存在しない場合は失敗する。',
      inputSchema: { id: z.number().int() },
      annotations: { destructiveHint: false },
    },
    handlers.publishGallery,
  );

  server.registerTool(
    'delete_gallery',
    {
      title: 'gallery 削除',
      description: 'gallery を削除する。復元はできない。削除前に list_gallery で対象の id を必ず確認すること。',
      inputSchema: { id: z.number().int() },
      annotations: { destructiveHint: true },
    },
    handlers.deleteGallery,
  );
};
