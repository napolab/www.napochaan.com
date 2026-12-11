import { errAsync, fromPromise, okAsync } from 'neverthrow';
import { z } from 'zod';

// 正準のデフォルト値は依存ゼロの葉モジュール(globals 本体は revalidate hook を引く)。
// src/globals に path alias は無く tsconfig の paths 変更は禁止なので相対。
import { HOME_DEFAULTS } from '../../../../globals/home-defaults';
import { InvalidInputError, PayloadOperationError } from '../../errors';
import { ok, toToolError } from '../shared/tool-result';

import type { McpToolError } from '../../errors';
import type { ToolResult } from '../shared/tool-result';
import type { McpServer } from '@modelcontextprotocol/server';
import type { Home, User } from '@payload-types';
import type { ResultAsync } from 'neverthrow';
import type { Payload } from 'payload';

// home はトップページ(/)の Hero と `$ whoami` のコピーを持つ単一ドキュメントの global。
// richText を持たないので MarkdownCodec は渡さない。deps は payload と user だけ。
export type HomeToolDeps = {
  payload: Payload;
  user: User;
};

type HomeCopy = {
  kicker: string;
  name: string;
  lead: string;
  sub: string;
  skills: string[];
  now: string;
  likes: string;
  wants: string;
  statement: string;
};

export type HomeUpdateInput = Partial<HomeCopy>;

const COPY_KEYS = ['kicker', 'name', 'lead', 'sub', 'skills', 'now', 'likes', 'wants', 'statement'] as const;

// 未設定(null / undefined = まだ admin から保存されていない)の項目は、web が表示する
// built-in default を実効値として返す。空文字は「意図的に空」なのでそのまま返す。
const toCopy = (doc: Home): HomeCopy => ({
  kicker: doc.kicker ?? HOME_DEFAULTS.kicker,
  name: doc.name ?? HOME_DEFAULTS.name,
  lead: doc.lead ?? HOME_DEFAULTS.lead,
  sub: doc.sub ?? HOME_DEFAULTS.sub,
  skills: doc.skills ? doc.skills.map((row) => row.value) : [...HOME_DEFAULTS.skills],
  now: doc.now ?? HOME_DEFAULTS.now,
  likes: doc.likes ?? HOME_DEFAULTS.likes,
  wants: doc.wants ?? HOME_DEFAULTS.wants,
  statement: doc.statement ?? HOME_DEFAULTS.statement,
});

// 指定されたキーだけを現在値の上に重ねる(undefined は「変更なし」)。
const mergeCopy = (current: HomeCopy, input: HomeUpdateInput): HomeCopy => ({
  kicker: input.kicker ?? current.kicker,
  name: input.name ?? current.name,
  lead: input.lead ?? current.lead,
  sub: input.sub ?? current.sub,
  skills: input.skills ?? current.skills,
  now: input.now ?? current.now,
  likes: input.likes ?? current.likes,
  wants: input.wants ?? current.wants,
  statement: input.statement ?? current.statement,
});

const hasAnyField = (input: HomeUpdateInput): boolean => COPY_KEYS.some((key) => input[key] !== undefined);

const requireAnyField = (input: HomeUpdateInput): ResultAsync<HomeUpdateInput, McpToolError> =>
  hasAnyField(input)
    ? okAsync(input)
    : errAsync(new InvalidInputError(`更新するフィールドが 1 つも指定されていません。指定可能: ${COPY_KEYS.join(' / ')}。get_home で現在値を確認してから、変えたいフィールドだけ渡してください。`));

export const createHomeToolHandlers = (deps: HomeToolDeps) => {
  const { payload, user } = deps;

  // 最新の draft(= admin で編集中の値)を読む。公開版ではなく最新 version を土台にするのは、
  // 未公開の編集を update_home の publish で黙って巻き込む/失うのを避けるため。
  const findLatest = (): ResultAsync<Home, McpToolError> =>
    fromPromise(payload.findGlobal({ slug: 'home', draft: true, overrideAccess: false, user, depth: 0 }), (cause) => new PayloadOperationError('home の取得に失敗しました', { cause }));

  return {
    getHome: (): Promise<ToolResult> =>
      findLatest()
        .map((doc) => ({
          ...toCopy(doc),
          status: doc._status ?? 'draft',
          note:
            doc._status === 'published'
              ? '最新の編集は公開済み。'
              : '最新の編集は draft(未公開)。トップページ(/)に出ているのは最後に公開された版(未公開なら built-in default)。update_home は公開まで行う。',
        }))
        .match(ok, toToolError),

    updateHome: (input: HomeUpdateInput): Promise<ToolResult> =>
      requireAnyField(input)
        .andThen(findLatest)
        // draft-promotion: versions.drafts が有効なため、bare `_status` だけの update は
        // 浅くマージされ未公開の編集を失う。最新値に入力を重ね、全フィールドを
        // published 付きで再送する(blog の publishPost と同じ形)。
        .andThen((doc) => {
          const merged = mergeCopy(toCopy(doc), input);

          return fromPromise(
            payload.updateGlobal({
              slug: 'home',
              data: { ...merged, skills: merged.skills.map((value) => ({ value })), _status: 'published' },
              overrideAccess: false,
              user,
            }),
            (cause) => new PayloadOperationError('home の更新に失敗しました', { cause }),
          );
        })
        .map((updated) => ({
          ...toCopy(updated),
          status: updated._status ?? 'draft',
          note: '公開した。global の afterChange hook が web のキャッシュを purge するので、トップページ(/)にすぐ反映される。',
        }))
        .match(ok, toToolError),
  };
};

export const registerHomeTools = (server: McpServer, deps: HomeToolDeps): void => {
  const handlers = createHomeToolHandlers(deps);

  server.registerTool(
    'get_home',
    {
      title: 'home 取得',
      description: 'トップページ(/)の Hero(kicker / name / lead / sub)と `$ whoami`(skills / now / likes / wants / statement)のコピーを返す。最新の編集が draft か公開済みかも status で示す。',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    handlers.getHome,
  );

  server.registerTool(
    'update_home',
    {
      title: 'home 更新(公開)',
      description:
        'トップページ(/)の Hero と `$ whoami` のコピーを更新して公開する。指定したフィールドだけが変わり、未指定のフィールドは現在値のまま。draft では止まらず、保存と同時に公開されて / のキャッシュが purge される。',
      inputSchema: {
        kicker: z.string().optional().describe('Hero 最上部の mono ラベル。例: "// おそろしき、なんでも屋 — engineer / DJ / VJ"'),
        name: z.string().optional().describe('Hero のワードマーク。例: "napochaan"'),
        lead: z.string().optional().describe('Hero のリード(引用ブロック。タイプライター表示)'),
        sub: z.string().optional().describe('Hero のサブコピー(リードの下の mono 1 行)'),
        skills: z.array(z.string().min(1)).optional().describe('`$ whoami` の skills。配列全体を置き換える(部分追加ではない)。web では " · " で連結して表示される'),
        now: z.string().optional().describe('`$ whoami` の now'),
        likes: z.string().optional().describe('`$ whoami` の likes'),
        wants: z.string().optional().describe('`$ whoami` の wants'),
        statement: z.string().optional().describe('`$ whoami` の下に出る一段落の statement。空文字にすると非表示'),
      },
      annotations: { destructiveHint: false },
    },
    handlers.updateHome,
  );
};
