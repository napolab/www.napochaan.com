import type { XSyndicationPost, XSyndicationPostFields } from '@utils/x-embed/syndication';

// X の埋め込み(widgets.js)が描くカードの高さを、syndication データ(@utils/x-embed/syndication)
// から SSR 時に見積もる純関数。widgets.js がポストを差し込む前に [data-x-embed-target] が
// この高さを確保しておけば、差し込みで下の本文が押し下げられない(CLS)。
//
// 箱の幅 B での予約高さ = fixed[bucket] + (min(B, 550) − 51) × mediaRatio
//   - bucket: B < 300 → phone / 300 ≤ B < 360 → narrow / 360 ≤ B < 500 → mid / B ≥ 500 → wide
//   - fixed:  上下マージン 20px・ヘッダ・本文の行・日時・アクション行・メディア前の余白・
//             引用カードの枠など、幅でほぼ変わらない部分(本文の行数は bucket の代表幅で数える)
//   - mediaRatio: 単一メディアの min(高さ / 幅, 1)。縦長の動画や 4:5 の写真は正方形に描かれる
// 同じ式を x-embed の styles.css.ts が CSS(コンテナクエリ + calc)で持つ。定数の一致は
// converters/x-embed/reserve-css-sync.test.ts が styles.css.ts のソースを読んで固定する。
//
// 係数は 7 ポストを幅 250〜550px で実測した値(./fixtures/measured.json)に合わせてある。
// 較正していない形(複数メディア・リンクカード / 投票・返信・編集済み・長文・引用先に
// メディアが重なるもの)は undefined を返し、呼び出し側は従来の 16rem に戻す。

export type XEmbedBucket = 'phone' | 'narrow' | 'mid' | 'wide';

export type XEmbedReserve = {
  fixed: Record<XEmbedBucket, number>;
  mediaRatio: number;
};

// ウィジェットの最大幅と、カード内のメディアの左右の余白の合計(メディア幅 = W − 51)。
export const X_EMBED_MAX_WIDTH_PX = 550;
export const X_EMBED_MEDIA_INSET_PX = 51;

// bucket の境界(箱の幅)。X 側のレイアウトは 345〜360px のどこかで narrow(本文 14px)から
// wide(本文 20px)に切り替わる。
// phone と narrow は同じ narrow レイアウトで、本文の行数を数える代表幅だけが違う(スマホの本文
// 幅の figure は 252〜311px。300px 未満を 320px で数えると行が足りず最大 38px 不足した)。
export const X_EMBED_NARROW_MIN_WIDTH_PX = 300;
export const X_EMBED_MID_MIN_WIDTH_PX = 360;
export const X_EMBED_WIDE_MIN_WIDTH_PX = 500;

type Layout = {
  fontSizePX: number;
  lineHeightPX: number;
  // テキストもメディアも無いときの高さ(マージン 20px + ヘッダ + 日時 + アクション行)。
  basePX: number;
  // 本文とメディアの間。
  mediaGapPX: number;
  // 引用カード(枠 + ヘッダ + 引用先メディアまでの余白)。引用先の本文の行は別に足す。
  quoteBasePX: number;
};

const NARROW_LAYOUT = { fontSizePX: 14, lineHeightPX: 19, basePX: 210, mediaGapPX: 24, quoteBasePX: 81 } as const satisfies Layout;

const WIDE_LAYOUT = { fontSizePX: 20, lineHeightPX: 24, basePX: 221, mediaGapPX: 22, quoteBasePX: 85 } as const satisfies Layout;

// 各 bucket の本文の行数を数える代表の箱の幅。wide はデスクトップの実寸(550px 固定)。
// phone の 270 は実機の本文幅(360 / 390px 幅の画面で figure 252 / 277px)の間で、実測との
// ずれが最小(±21px 以内)になる値。
const BUCKETS = {
  phone: { layout: NARROW_LAYOUT, boxWidthPX: 270 },
  narrow: { layout: NARROW_LAYOUT, boxWidthPX: 320 },
  mid: { layout: WIDE_LAYOUT, boxWidthPX: 430 },
  wide: { layout: WIDE_LAYOUT, boxWidthPX: X_EMBED_MAX_WIDTH_PX },
} as const satisfies Record<XEmbedBucket, { layout: Layout; boxWidthPX: number }>;

// 本文の幅 = W − 49。
const TEXT_INSET_PX = 49;

// 引用カードの中の本文(15px / 20px)。左右に 12px ずつの内側余白。
const QUOTED_TEXT = { fontSizePX: 15, lineHeightPX: 20, insetPX: X_EMBED_MEDIA_INSET_PX + 24 } as const;

// CJK / 全角を含む本文は実測で数 px 高い(フォントのフォールバックによる行ボックス差)。
const CJK_EXTRA_PX = 6;

const CALIBRATED_MEDIA_TYPES: ReadonlySet<string> = new Set(['photo', 'video', 'animated_gif']);

type Media = { width: number; height: number };

type PostShape = { text: string; media: Media | undefined };

type EmbedShape = PostShape & { quoted: PostShape | undefined };

// --- visible text ---------------------------------------------------------------------

type Replacement = { start: number; end: number; text: string };

// display_text_range は UTF-16 の位置、entities の indices はコードポイントの位置で来る
// (絵文字を含む 2121076974047371649 で確認: range の終端 231 が UTF-16 でのハッシュタグの終端)。
const codePointIndexOf = (text: string, utf16Offset: number): number => Array.from(text.slice(0, utf16Offset)).length;

const replacementsOf = (fields: XSyndicationPostFields): Replacement[] => {
  const urls = (fields.entities?.urls ?? []).map(({ indices: [start, end], display_url }) => ({ start, end, text: display_url }));
  // メディアの t.co リンクは本文に出ない(range に含まれていても)。
  const media = (fields.entities?.media ?? []).map(({ indices: [start, end] }) => ({ start, end, text: '' }));

  return [...urls, ...media].toSorted((a, b) => a.start - b.start);
};

const decodeEntities = (text: string): string => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');

/** The post text as the widget shows it: display range, t.co links as their display URLs, no media link. */
export const visibleTextOf = (fields: XSyndicationPostFields): string => {
  const codePoints = Array.from(fields.text);
  const [startUTF16, endUTF16] = fields.display_text_range;
  const start = codePointIndexOf(fields.text, startUTF16);
  const end = codePointIndexOf(fields.text, endUTF16);
  const inRange = replacementsOf(fields).filter((replacement) => replacement.start >= start && replacement.start < end);
  const { pieces, cursor } = inRange.reduce<{ pieces: string[]; cursor: number }>(
    (acc, replacement) => ({ pieces: [...acc.pieces, codePoints.slice(acc.cursor, replacement.start).join(''), replacement.text], cursor: Math.max(acc.cursor, replacement.end) }),
    { pieces: [], cursor: start },
  );

  return decodeEntities([...pieces, codePoints.slice(cursor, end).join('')].join('')).trim();
};

// --- glyph widths ---------------------------------------------------------------------

// 全角で描かれる文字(漢字・かな・ハングル・CJK 記号・全角英数)。長音符 ー は Common なので範囲で拾う。
const WIDE_CLASS = String.raw`\p{Script=Han}\p{Script=Hangul}\u3000-\u30ff\uff01-\uff60\uffe0-\uffe6`;

const WIDE_CHAR = new RegExp(`[${WIDE_CLASS}]`, 'u');

// ゼロ幅: 結合文字・異体字セレクタ(Mn)と書式文字(ZWSP / ZWNJ / ZWJ などの Cf)。
const ZERO_WIDTH_CHAR = /\p{M}|\p{Cf}/u;

const EMOJI_CHAR = /\p{Extended_Pictographic}/u;

// 1 文字の幅(em)。実測の折り返し位置から合わせた概算(X のウィジェットのフォント = Chirp 系)。
const LATIN_WIDTHS_EM: ReadonlyArray<readonly [RegExp, number]> = [
  [/[A-Z]/, 0.62],
  [/[a-z]/, 0.46],
  [/[0-9]/, 0.55],
  [/ /, 0.25],
  [/[.,:;'!|]/, 0.27],
];

const OTHER_WIDTH_EM = 0.6;

const glyphWidthEm = (char: string): number => {
  if (ZERO_WIDTH_CHAR.test(char)) return 0;
  if (EMOJI_CHAR.test(char)) return 1.3;
  if (WIDE_CHAR.test(char)) return 1;

  return LATIN_WIDTHS_EM.find(([pattern]) => pattern.test(char))?.[1] ?? OTHER_WIDTH_EM;
};

const widthEmOf = (token: string): number => Array.from(token).reduce((sum, char) => sum + glyphWidthEm(char), 0);

export const hasWideGlyph = (text: string): boolean => WIDE_CHAR.test(text);

// --- line breaking --------------------------------------------------------------------

// 全角文字は 1 字ずつ、それ以外は空白で区切った語ごとに折り返す。
const TOKEN = new RegExp(String.raw`[${WIDE_CLASS}]|\s+|[^\s${WIDE_CLASS}]+`, 'gu');

type LineState = { lines: number; used: number };

// 語を置く: 入らなければ次の行へ。1 行に収まらない語(長い URL など)は行をまたいで割る。
const placeWord = (state: LineState, width: number, lineWidth: number): LineState => {
  if (state.used + width <= lineWidth) return { lines: state.lines, used: state.used + width };
  const start = state.used === 0 ? state : { lines: state.lines + 1, used: 0 };
  if (width <= lineWidth) return { lines: start.lines, used: width };
  const overflow = Math.ceil(width / lineWidth) - 1;

  return { lines: start.lines + overflow, used: width - overflow * lineWidth };
};

// 行末の空白は行からはみ出してよい(折り返しの原因にならない)。
const placeToken = (state: LineState, token: string, lineWidth: number): LineState => {
  const width = widthEmOf(token);
  if (/^\s+$/u.test(token)) return { lines: state.lines, used: state.used + width };

  return placeWord(state, width, lineWidth);
};

const paragraphLines = (paragraph: string, lineWidthEm: number): number =>
  (paragraph.match(TOKEN) ?? []).reduce<LineState>((state, token) => placeToken(state, token, lineWidthEm), { lines: 1, used: 0 }).lines;

/** How many lines `text` wraps to in a column `textWidthPX` wide at `fontSizePX` (0 for no text). */
export const countTextLines = (text: string, { fontSizePX, textWidthPX }: { fontSizePX: number; textWidthPX: number }): number => {
  if (text === '') return 0;

  return text.split('\n').reduce((sum, paragraph) => sum + paragraphLines(paragraph.trimEnd(), textWidthPX / fontSizePX), 0);
};

/** The widget's layout at a box width: narrow below the mode switch, wide (20px text) above. */
const layoutAt = (boxWidthPX: number): Layout => (boxWidthPX < X_EMBED_MID_MIN_WIDTH_PX ? NARROW_LAYOUT : WIDE_LAYOUT);

/** Lines of the post's own text at a box width (used by the calibration test to check the text model). */
export const estimateTextLinesAt = (fields: XSyndicationPostFields, boxWidthPX: number): number => {
  const widgetWidth = Math.min(boxWidthPX, X_EMBED_MAX_WIDTH_PX);

  return countTextLines(visibleTextOf(fields), { fontSizePX: layoutAt(boxWidthPX).fontSizePX, textWidthPX: widgetWidth - TEXT_INSET_PX });
};

// --- shape ----------------------------------------------------------------------------

const isCalibratedPost = (fields: XSyndicationPostFields): boolean => {
  if (fields.card !== undefined || fields.note_tweet !== undefined) return false;
  if (fields.in_reply_to_status_id_str !== undefined || fields.isEdited === true) return false;
  const media = fields.mediaDetails ?? [];
  if (media.length > 1) return false;

  return media.every((item) => CALIBRATED_MEDIA_TYPES.has(item.type));
};

const postShapeOf = (fields: XSyndicationPostFields): PostShape | undefined => {
  if (!isCalibratedPost(fields)) return undefined;
  const [media] = fields.mediaDetails ?? [];

  return { text: visibleTextOf(fields), media: media === undefined ? undefined : { width: media.original_info.width, height: media.original_info.height } };
};

const embedShapeOf = (post: XSyndicationPost): EmbedShape | undefined => {
  const own = postShapeOf(post);
  if (own === undefined) return undefined;
  if (post.quoted_tweet === undefined) return { ...own, quoted: undefined };
  const quoted = postShapeOf(post.quoted_tweet);
  // mediaRatio は 1 枚分しか持てない: 本文と引用先の両方にメディアがあるものは未較正。
  if (quoted === undefined || (own.media !== undefined && quoted.media !== undefined)) return undefined;

  return { ...own, quoted };
};

// --- height ---------------------------------------------------------------------------

const mediaRatioOf = (media: Media | undefined): number => (media === undefined ? 0 : Math.min(media.height / media.width, 1));

const quoteHeightPX = (quoted: PostShape | undefined, layout: Layout, widgetWidth: number): number => {
  if (quoted === undefined) return 0;
  const lines = countTextLines(quoted.text, { fontSizePX: QUOTED_TEXT.fontSizePX, textWidthPX: widgetWidth - QUOTED_TEXT.insetPX });

  return layout.quoteBasePX + lines * QUOTED_TEXT.lineHeightPX;
};

const fixedHeightPX = (shape: EmbedShape, bucket: XEmbedBucket): number => {
  const { layout, boxWidthPX } = BUCKETS[bucket];
  const widgetWidth = Math.min(boxWidthPX, X_EMBED_MAX_WIDTH_PX);
  const lines = countTextLines(shape.text, { fontSizePX: layout.fontSizePX, textWidthPX: widgetWidth - TEXT_INSET_PX });
  const cjk = hasWideGlyph(shape.text) ? CJK_EXTRA_PX : 0;
  const mediaGap = shape.media === undefined ? 0 : layout.mediaGapPX;

  return Math.round(layout.basePX + lines * layout.lineHeightPX + cjk + mediaGap + quoteHeightPX(shape.quoted, layout, widgetWidth));
};

/**
 * The height to reserve for a post's embed, or undefined for a shape the model is not
 * calibrated for (the embed then keeps the default 16rem).
 */
export const estimateXEmbedReserve = (post: XSyndicationPost): XEmbedReserve | undefined => {
  const shape = embedShapeOf(post);
  if (shape === undefined) return undefined;

  return {
    fixed: { phone: fixedHeightPX(shape, 'phone'), narrow: fixedHeightPX(shape, 'narrow'), mid: fixedHeightPX(shape, 'mid'), wide: fixedHeightPX(shape, 'wide') },
    mediaRatio: Math.round(mediaRatioOf(shape.media ?? shape.quoted?.media) * 10000) / 10000,
  };
};

export const xEmbedBucketOf = (boxWidthPX: number): XEmbedBucket => {
  if (boxWidthPX < X_EMBED_NARROW_MIN_WIDTH_PX) return 'phone';
  if (boxWidthPX < X_EMBED_MID_MIN_WIDTH_PX) return 'narrow';
  if (boxWidthPX < X_EMBED_WIDE_MIN_WIDTH_PX) return 'mid';

  return 'wide';
};

/** The reserved height at a box width — the TS twin of the min-height formula in converters/x-embed/styles.css.ts. */
export const xEmbedReserveAt = (reserve: XEmbedReserve, boxWidthPX: number): number =>
  reserve.fixed[xEmbedBucketOf(boxWidthPX)] + (Math.min(boxWidthPX, X_EMBED_MAX_WIDTH_PX) - X_EMBED_MEDIA_INSET_PX) * reserve.mediaRatio;
