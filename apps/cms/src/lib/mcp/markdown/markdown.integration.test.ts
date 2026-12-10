import { editorConfigFactory } from '@payloadcms/richtext-lexical';
import { describe, expect, it } from 'vitest';

import { unescapeEmphasis } from '@utils/lexical/emphasis';

import { blogEditorFeatures } from '../../payload/editor-features';

import { createMarkdownCodec, validateBlockFences } from '.';

import type { SanitizedServerEditorConfig } from '@payloadcms/richtext-lexical';
import type { Blog } from '@payload-types';

// codec を本物の editorConfig(blogEditorFeatures — mock なし)で往復させる統合テスト。
// SanitizedConfig は BlocksFeature の sanitizeFields(ImageRow の media relationship)と
// link/upload feature の collection フィルタが読む最小限だけをスタブする。
const buildEditorConfig = async (): Promise<SanitizedServerEditorConfig> => {
  const config = { collections: [{ slug: 'media', admin: {}, upload: {}, fields: [] }], blocks: [] } as unknown as Parameters<typeof editorConfigFactory.fromFeatures>[0]['config'];

  return editorConfigFactory.fromFeatures({ config, features: blogEditorFeatures });
};

const URL_HTTPS = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const bodyWithBlock = (fields: Record<string, unknown>): Blog['body'] =>
  ({
    root: {
      type: 'root',
      children: [{ type: 'block', version: 2, format: '', fields }],
      direction: null,
      format: '',
      indent: 0,
      version: 1,
    },
  }) as Blog['body'];

const blockFieldsOf = (body: Blog['body']): Record<string, unknown> | undefined => {
  const [node] = body.root.children;
  if (node === undefined || node.type !== 'block') return undefined;

  return typeof node.fields === 'object' && node.fields !== null ? (node.fields as Record<string, unknown>) : undefined;
};

// block fields → toMarkdown(公開リンク行) → toLexical(+tree transform) → 同じ block fields。
// id は toLexical 側で新規採番されるため除いて比較し、形式だけ確認する。
describe('markdown codec round-trip for youtube-embed (real editorConfig)', () => {
  const roundTrip = async (fields: Record<string, unknown>) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const markdown = codec.toMarkdown(bodyWithBlock({ blockType: 'youtube-embed', id: 'seed-id', ...fields }));
    const body = codec.toLexical(markdown);
    const roundTripped = blockFieldsOf(body);
    expect(roundTripped?.id).toMatch(/^[0-9a-f]{24}$/);
    const { id: _id, ...rest } = roundTripped ?? {};

    return { markdown, rest };
  };

  it('round-trips a caption-less embed through the bare URL line', async () => {
    const { markdown, rest } = await roundTrip({ url: URL_HTTPS });
    expect(markdown.trim()).toBe(URL_HTTPS);
    expect(rest).toEqual({ blockType: 'youtube-embed', url: URL_HTTPS });
  });

  it('round-trips a captioned embed through the [caption](url) line', async () => {
    const { markdown, rest } = await roundTrip({ url: URL_HTTPS, caption: 'Rick roll' });
    expect(markdown.trim()).toBe(`[Rick roll](${URL_HTTPS})`);
    expect(rest).toEqual({ blockType: 'youtube-embed', url: URL_HTTPS, caption: 'Rick roll' });
  });

  it('round-trips a caption containing ] (escaped on export, restored by the transform)', async () => {
    const { markdown, rest } = await roundTrip({ url: URL_HTTPS, caption: 'a ] b' });
    expect(markdown.trim()).toBe(`[a \\] b](${URL_HTTPS})`);
    expect(rest).toEqual({ blockType: 'youtube-embed', url: URL_HTTPS, caption: 'a ] b' });
  });

  it('keeps surrounding prose intact when the embed sits between paragraphs', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const body = codec.toLexical(['intro', '', URL_HTTPS, '', 'outro'].join('\n'));
    expect(body.root.children).toEqual([
      expect.objectContaining({ type: 'paragraph' }),
      expect.objectContaining({ type: 'block', fields: expect.objectContaining({ blockType: 'youtube-embed', url: URL_HTTPS }) }),
      expect.objectContaining({ type: 'paragraph' }),
    ]);
  });
});

const X_URL = 'https://x.com/naporitan/status/1234567890123456789';

// x-embed も youtube-embed と同じ公開リンク行で往復する。emphasis-prone な URL は
// export 側で _ / * / ` / ~ をバックスラッシュエスケープし、書かれた URL のまま往復する。
describe('markdown codec round-trip for x-embed (real editorConfig)', () => {
  const roundTrip = async (fields: Record<string, unknown>) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const markdown = codec.toMarkdown(bodyWithBlock({ blockType: 'x-embed', id: 'seed-id', ...fields }));
    const body = codec.toLexical(markdown);
    const roundTripped = blockFieldsOf(body);
    const { id: _id, ...rest } = roundTripped ?? {};

    return { markdown, body, rest, id: roundTripped?.id };
  };

  it('round-trips a caption-less embed through the bare URL line', async () => {
    const { markdown, rest, id } = await roundTrip({ url: X_URL });
    expect(markdown.trim()).toBe(X_URL);
    expect(id).toMatch(/^[0-9a-f]{24}$/);
    expect(rest).toEqual({ blockType: 'x-embed', url: X_URL });
  });

  it('round-trips a captioned embed through the [caption](url) line', async () => {
    const { markdown, rest } = await roundTrip({ url: X_URL, caption: 'VJ' });
    expect(markdown.trim()).toBe(`[VJ](${X_URL})`);
    expect(rest).toEqual({ blockType: 'x-embed', url: X_URL, caption: 'VJ' });
  });

  it('round-trips a caption containing ] (escaped on export, restored by the transform)', async () => {
    const { markdown, rest } = await roundTrip({ url: X_URL, caption: 'a ] b' });
    expect(markdown.trim()).toBe(`[a \\] b](${X_URL})`);
    expect(rest).toEqual({ blockType: 'x-embed', url: X_URL, caption: 'a ] b' });
  });

  // 既知の限界(youtube-embed と同じ lexical link node の制約): [ を含む caption は
  // \[ にエスケープして書き出すが、re-import では link にならず段落のまま残る(実測)。
  it('a caption containing [ ] is exported escaped but re-imports as a plain paragraph (known lexical limitation)', async () => {
    const { markdown, body } = await roundTrip({ url: X_URL, caption: 'a [b] c' });
    expect(markdown.trim()).toBe(`[a \\[b\\] c](${X_URL})`);
    expect(body.root.children).toEqual([expect.objectContaining({ type: 'paragraph' })]);
  });

  it('round-trips a URL with a query string as written', async () => {
    const url = `${X_URL}?s=20`;
    const { markdown, rest } = await roundTrip({ url });
    expect(markdown.trim()).toBe(url);
    expect(rest).toEqual({ blockType: 'x-embed', url });
  });

  it('round-trips a twitter.com URL as written', async () => {
    const url = 'https://twitter.com/naporitan/status/1234567890123456789';
    const { rest } = await roundTrip({ url });
    expect(rest).toEqual({ blockType: 'x-embed', url });
  });

  it.each([
    ['https://x.com/_a_/status/1', 'https://x.com/\\_a\\_/status/1'],
    ['https://x.com/naporitan/status/1?t=_x_', 'https://x.com/naporitan/status/1?t=\\_x\\_'],
    ['https://x.com/naporitan/status/1?t=a~~b~~', 'https://x.com/naporitan/status/1?t=a\\~\\~b\\~\\~'],
    ['https://x.com/naporitan/status/1?t=a`b`', 'https://x.com/naporitan/status/1?t=a\\`b\\`'],
  ])('exports a caption-less emphasis-prone %j escaped and re-imports the exact URL (screen name and query kept)', async (url, escaped) => {
    const { markdown, rest } = await roundTrip({ url });
    expect(markdown.trim()).toBe(escaped);
    expect(rest).toEqual({ blockType: 'x-embed', url });
    expect(validateBlockFences(markdown)).toEqual([]);
  });

  it('keeps an inline X link inside a sentence as a normal link paragraph', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const body = codec.toLexical(`前文 [ポスト](${X_URL}) 後文`);
    expect(body.root.children).toEqual([
      expect.objectContaining({
        type: 'paragraph',
        children: [
          expect.objectContaining({ type: 'text', text: '前文 ' }),
          expect.objectContaining({ type: 'link', fields: expect.objectContaining({ url: X_URL }), children: [expect.objectContaining({ text: 'ポスト' })] }),
          expect.objectContaining({ type: 'text', text: ' 後文' }),
        ],
      }),
    ]);
  });

  it('embeds youtube and x links side by side in one body', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const body = codec.toLexical(['intro', '', URL_HTTPS, '', X_URL, '', 'outro'].join('\n'));
    expect(body.root.children).toEqual([
      expect.objectContaining({ type: 'paragraph' }),
      expect.objectContaining({ type: 'block', fields: expect.objectContaining({ blockType: 'youtube-embed', url: URL_HTTPS }) }),
      expect.objectContaining({ type: 'block', fields: expect.objectContaining({ blockType: 'x-embed', url: X_URL }) }),
      expect.objectContaining({ type: 'paragraph' }),
    ]);
  });
});

// 素の URL 行が lexical の italic/bold transformer に分割される問題(実測)への対処:
//   - export: 対になる _ / * を含む URL は \\_ / \\* にエスケープして書き出し、
//     importer が文字どおりに戻すので URL は 1 文字も失われずに往復する。
//   - write: エスケープされていない分割されうる単独行は validateBlockFences が拒否する。
describe('youtube-embed URLs containing emphasis delimiters (real editorConfig)', () => {
  const roundTrip = async (url: string) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const markdown = codec.toMarkdown(bodyWithBlock({ blockType: 'youtube-embed', id: 'seed-id', url }));
    const fields = blockFieldsOf(codec.toLexical(markdown));

    return { markdown: markdown.trim(), fields };
  };

  it.each([
    ['https://youtu.be/_abcdefghi_', 'https://youtu.be/\\_abcdefghi\\_'],
    ['https://youtu.be/__abcdefgh_', 'https://youtu.be/\\_\\_abcdefgh\\_'],
    ['https://www.youtube.com/watch?v=_abcdefghi_', 'https://www.youtube.com/watch?v=\\_abcdefghi\\_'],
    [`${URL_HTTPS}&t=_x_`, `${URL_HTTPS}&t=\\_x\\_`],
    [`${URL_HTTPS}&t=*x*`, `${URL_HTTPS}&t=\\*x\\*`],
  ])('exports %j escaped and re-imports the exact URL', async (url, escaped) => {
    const { markdown, fields } = await roundTrip(url);
    expect(markdown).toBe(escaped);
    expect(fields).toEqual(expect.objectContaining({ blockType: 'youtube-embed', url }));
    expect(validateBlockFences(markdown)).toEqual([]);
  });

  // soundness matrix: 素の単独行 URL は「write 側で拒否される」か「書いたとおりの url で
  // block になる」かのどちらか。どちらでもない(黙って壊れる)形があってはならない。
  it.each([
    'https://youtu.be/_abcdefghi_',
    'https://youtu.be/_abcdefghij',
    'https://youtu.be/abcdefghij_',
    'https://youtu.be/ab_cdefghij',
    'https://youtu.be/a_b_cdefghi',
    'https://youtu.be/__abcdefgh_',
    'https://youtu.be/_abc_defghi',
    'https://www.youtube.com/watch?v=_abcdefghi_',
    'https://www.youtube.com/watch?v=_abcdefghi_&x=1',
    `${URL_HTTPS}&t=_x_`,
    `${URL_HTTPS}&t=*x*`,
    `${URL_HTTPS}&t=a*b*c`,
    `${URL_HTTPS}&si=_ab_cd`,
    `${URL_HTTPS}&si=ab-_cd`,
    `${URL_HTTPS}&t=_x\\\\_`,
    `${URL_HTTPS}&t=a~~b~~`,
    `${URL_HTTPS}&t=a~b~c`,
    `${URL_HTTPS}&t=a\`b\``,
  ])('a bare %j line is either rejected on write or embedded verbatim', async (url) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const rejected = validateBlockFences(url).length > 0;
    const fields = blockFieldsOf(codec.toLexical(url));
    const embeddedVerbatim = fields?.blockType === 'youtube-embed' && fields.url === url;
    expect(rejected || embeddedVerbatim).toBe(true);
  });
});

// x-embed の素の単独行 URL の soundness matrix(youtube-embed と同じ判定を共有する)。
describe('x-embed URLs containing emphasis delimiters (real editorConfig)', () => {
  it.each([
    'https://x.com/_a_/status/1',
    'https://x.com/_a/status/1',
    'https://x.com/a_/status/1',
    'https://x.com/_a/status/1?t=b_',
    'https://x.com/a_b/status/1?t=c_d',
    'https://x.com/_na_po_/status/1',
    'https://x.com/__ab__/status/1',
    'https://x.com/a/status/1?t=_x_',
    'https://x.com/a/status/1?t=*x*',
    'https://x.com/a/status/1?t=_x\\\\_',
    'https://x.com/a/status/1?t=*x\\\\*',
    'https://x.com/a/status/1?t=a~b',
    'https://x.com/a/status/1?t=a~b~c',
    'https://x.com/a/status/1?t=a~~b~~',
    'https://x.com/a/status/1?t=~x~',
    'https://x.com/a/status/1?t=a`b`',
    'https://x.com/a/status/1?t=^x^',
    'https://x.com/a/status/1?t===x==',
  ])('a bare %j line is either rejected on write or embedded verbatim', async (url) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const rejected = validateBlockFences(url).length > 0;
    const fields = blockFieldsOf(codec.toLexical(url));
    const embeddedVerbatim = fields?.blockType === 'x-embed' && fields.url === url;
    expect(rejected || embeddedVerbatim).toBe(true);
  });
});

// [caption](URL) の caption の soundness matrix: 「write 側で拒否される」か「書き手の意図どおりの
// caption(importer がエスケープを戻した形 = unescapeEmphasis)で block になる」かのどちらか。
// 実測: [@_napo_ の VJ](URL) は caption "@napo の VJ"、[a ~~b~~ c](URL) は "a b c" に黙って化ける。
describe('embed captions containing emphasis delimiters (real editorConfig)', () => {
  const X_POST = 'https://x.com/naporitan/status/1';
  const CAPTIONS = [
    '@_napo_ の VJ',
    '@\\_napo\\_ の VJ',
    'a *b* c',
    'a \\*b\\* c',
    'a `b` c',
    'a \\`b\\` c',
    'a ~~b~~ c',
    'a \\~\\~b\\~\\~ c',
    'a ~ b',
    'a ~x~ c',
    'a ^x^ c',
    'a ==x== c',
    'snake_case',
    'snake\\_case',
    '__init__',
    'a_b_c',
    'a _b',
    'a*b',
  ];

  // 実測で分割されることの固定(soundness matrix は「拒否 or そのまま」なので、分割が起きなくても通ってしまう)。
  it.each([`${X_POST}?t=a~~b~~`, `${X_POST}?t=a\`b\``, `${X_POST}?t=_x\\\\_`, `${URL_HTTPS}&t=_x\\\\_`])(
    'an unescaped bare %j line is split by the importer (no embed) and rejected on write',
    async (url) => {
      const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
      expect(blockFieldsOf(codec.toLexical(url))).toBeUndefined();
      expect(validateBlockFences(url)).toHaveLength(1);
    },
  );

  it.each([
    [X_POST, '@_napo_ の VJ', '@napo の VJ'],
    [X_POST, 'a ~~b~~ c', 'a b c'],
    [X_POST, 'a `b` c', 'a b c'],
    [URL_HTTPS, '@_napo_ の VJ', '@napo の VJ'],
  ])('an unescaped caption on [%j] loses its markers (%j → %j) and is rejected on write', async (url, caption, eaten) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const line = `[${caption}](${url})`;
    expect(blockFieldsOf(codec.toLexical(line))?.caption).toBe(eaten);
    expect(validateBlockFences(line)).toHaveLength(1);
  });

  // [caption](URL "title") も埋め込みになる(実測)ので、title 付きの行も caption を検証する。
  it.each([URL_HTTPS, X_POST])('a titled [caption](%j "t") line is checked too', async (url) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const line = `[@_napo_ の VJ](${url} "t")`;
    expect(blockFieldsOf(codec.toLexical(line))).toEqual(expect.objectContaining({ url, caption: '@napo の VJ' }));
    expect(validateBlockFences(line)).toHaveLength(1);
    expect(validateBlockFences(`[@\\_napo\\_ の VJ](${url} "t")`)).toEqual([]);
  });

  it.each([URL_HTTPS, X_POST].flatMap((url) => CAPTIONS.map((caption) => [url, caption] as const)))(
    '[%j] with caption %j is either rejected on write or embedded with the intended caption',
    async (url, caption) => {
      const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
      const line = `[${caption}](${url})`;
      const rejected = validateBlockFences(line).length > 0;
      const fields = blockFieldsOf(codec.toLexical(line));
      const embeddedAsIntended = fields?.url === url && fields.caption === unescapeEmphasis(caption);
      expect(rejected || embeddedAsIntended).toBe(true);
    },
  );

  // 往復は caption が prone か否かに依らず「常にエスケープ」で可逆(実測)。
  it.each([
    ['x-embed', X_POST, '@_napo_ の VJ'],
    ['x-embed', X_POST, 'a *b* c'],
    ['x-embed', X_POST, 'a `b` c'],
    ['x-embed', X_POST, 'a ~~b~~ c'],
    ['youtube-embed', URL_HTTPS, '@_napo_ の VJ'],
    ['youtube-embed', URL_HTTPS, 'a ~~b~~ c'],
  ])('%s round-trips caption %j through get_post → update_post', async (blockType, url, caption) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const markdown = codec.toMarkdown(bodyWithBlock({ blockType, id: 'seed-id', url, caption }));
    expect(validateBlockFences(markdown)).toEqual([]);
    const { id: _id, ...rest } = blockFieldsOf(codec.toLexical(markdown)) ?? {};
    expect(rest).toEqual({ blockType, url, caption });
  });
});

// get_post の出力は必ず update_post の検証を通り、同じ block(url は trim 後)に戻る。
// 区切りの直前に文字どおりの \ を持つ URL / caption(\_ / \\_)も、エスケープして書き出すので
// importer の \x 復元でバックスラッシュが落ちない。
describe('every embed export passes validation and round-trips (real editorConfig)', () => {
  const URLS = {
    'youtube-embed': [
      URL_HTTPS,
      'https://youtu.be/_abcdefghi_',
      `${URL_HTTPS}&t=_x_`,
      `${URL_HTTPS}&t=*x*`,
      `${URL_HTTPS}&t=a~~b~~`,
      `${URL_HTTPS}&t=a\`b\``,
      `${URL_HTTPS}&t=_x\\\\_`,
      `${URL_HTTPS}&t=\\_x\\_`,
      `${URL_HTTPS}&t=\\\\_x\\\\_`,
      `${URL_HTTPS} `,
      ` https://youtu.be/_abcdefghi_ `,
    ],
    'x-embed': [
      X_URL,
      'https://x.com/_a_/status/1',
      'https://x.com/_a/status/1?t=b_',
      'https://x.com/a/status/1?t=a~~b~~',
      'https://x.com/a/status/1?t=a`b`',
      'https://x.com/a/status/1?t=_x\\\\_',
      'https://x.com/a/status/1?t=\\_x\\_',
      'https://x.com/a/status/1?t=\\\\_x\\\\_',
      `${X_URL} `,
      ` https://x.com/_a_/status/1 `,
    ],
  } as const;
  const CAPTIONS = ['', 'VJ', '@_napo_ の VJ', 'a *b* ~~c~~ `d`', 'a \\_b\\_ c', 'a \\\\_b\\\\_ c', 'a ] b'];

  const cases = Object.entries(URLS).flatMap(([blockType, urls]) => urls.flatMap((url) => CAPTIONS.map((caption) => [blockType, url, caption] as const)));

  it.each(cases)('%s %j with caption %j', async (blockType, url, caption) => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const fields = caption === '' ? { blockType, id: 'seed-id', url } : { blockType, id: 'seed-id', url, caption };
    const markdown = codec.toMarkdown(bodyWithBlock(fields));
    expect(validateBlockFences(markdown)).toEqual([]);
    const { id: _id, ...rest } = blockFieldsOf(codec.toLexical(markdown)) ?? {};
    expect(rest).toEqual(caption === '' ? { blockType, url: url.trim() } : { blockType, url: url.trim(), caption });
  });

  // 保存値の url に前後の空白が残っていると [caption](URL ) が link として import されず、
  // 埋め込みが黙って失われていた(実測)。export 側で trim する。
  it('a stored url with a trailing space exports a link line the importer accepts', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const markdown = codec.toMarkdown(bodyWithBlock({ blockType: 'x-embed', id: 'seed-id', url: `${X_URL} `, caption: 'VJ' }));
    expect(markdown.trim()).toBe(`[VJ](${X_URL})`);
  });
});

const HEADER_TABLE = ['| A | B |', '| --- | --- |', '| 1 | 2 |'].join('\n');

type SerializedCellLike = { type: string; headerState: number };
type SerializedRowLike = { type: string; children: SerializedCellLike[] };

const tableRowsOf = (body: Blog['body']): SerializedRowLike[] => {
  const [node] = body.root.children;
  if (node === undefined || node.type !== 'table') return [];

  return (node as unknown as { children: SerializedRowLike[] }).children;
};

// vendor(EXPERIMENTAL_TableFeature)の markdown transformer の挙動を実 editorConfig で
// pin する。ソース精読からの推論でなく実行結果を固定する(markdown-fence-emission ルール)。
describe('markdown codec round-trip for tables (real editorConfig)', () => {
  it('imports a GFM header table into a table node with headerState=1 on the header row', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const rows = tableRowsOf(codec.toLexical(HEADER_TABLE));
    expect(rows).toHaveLength(2);
    expect(rows[0]?.children.map((cell) => cell.headerState)).toEqual([1, 1]);
    expect(rows[1]?.children.map((cell) => cell.headerState)).toEqual([0, 0]);
  });

  it('exports back to the same GFM string (divider restored under the header row)', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    expect(codec.toMarkdown(codec.toLexical(HEADER_TABLE)).trim()).toBe(HEADER_TABLE);
  });

  it('round-trips a header-less table without a divider line(非標準 GFM だが往復は安定)', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const md = ['| 1 | 2 |', '| 3 | 4 |'].join('\n');
    expect(codec.toMarkdown(codec.toLexical(md)).trim()).toBe(md);
  });

  it('round-trips inline formatting inside cells', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const md = '| **bold** | plain |';
    expect(codec.toMarkdown(codec.toLexical(md)).trim()).toBe(md);
  });

  // 実挙動: import 側は正規表現で literal "\n" を実改行に変換してから $convertFromMarkdownString
  // に渡すが、単一改行は soft break としてスペースに畳まれ LineBreakNode は作られない。
  // そのため export 側の \n→\\n 変換対象が残らず非可逆(brief の「round-trip する」想定は誤り
  // だったため実行結果に合わせて修正 — markdown-fence-emission ルール: ソース精読でなく実行で pin)。
  it('collapses a literal \\n inside a cell to a space on round-trip (vendor が単一改行を soft break として畳む — 非可逆)', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const md = '| a\\nb | c |';
    expect(codec.toMarkdown(codec.toLexical(md)).trim()).toBe('| a b | c |');
  });

  it('連続する同列数 table の import 挙動を snapshot で pin する(vendor はマージすることがある)', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const body = codec.toLexical(['| a | b |', '', '| c | d |'].join('\n'));
    expect(body.root.children.map((node) => node.type)).toMatchInlineSnapshot(`
      [
        "table",
        "table",
      ]
    `);
  });

  it('table と Code fence が同一本文で共存する', async () => {
    const codec = createMarkdownCodec<Blog['body']>(await buildEditorConfig());
    const md = ['| A |', '| --- |', '| 1 |', '', '```typescript', 'const x = 1;', '```'].join('\n');
    const body = codec.toLexical(md);
    expect(body.root.children.map((node) => node.type)).toMatchInlineSnapshot(`
      [
        "table",
        "block",
      ]
    `);
  });
});
