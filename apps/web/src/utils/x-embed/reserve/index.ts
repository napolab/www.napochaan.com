import type { XSyndicationPost, XSyndicationPostFields } from '@utils/x-embed/syndication';

// X の埋め込み(widgets.js)が描くカードの高さを、syndication データ(@utils/x-embed/syndication)
// から SSR 時に見積もる純関数。widgets.js がポストを差し込む前に [data-x-embed-target] が
// この高さを確保しておけば、差し込みで下の本文が押し下げられない(CLS)。
//
// 箱の幅 B での予約高さ = fixed[bucket] + (min(B, 550) − 51) × mediaRatio
//   - bucket: B < 300 → phone / 300 ≤ B < 360 → narrow / 360 ≤ B < 500 → mid / B ≥ 500 → wide
//   - fixed:  上下マージン 20px・ヘッダ・本文の行・日時・アクション行・メディア前の余白・
//             引用カードの枠と引用先の本文の行など、幅でほぼ変わらない部分(行数は bucket の
//             代表幅で数える)。メディアの実幅と W − 51 の差 × 比率もここに入る
//   - mediaRatio: メディアのブロック(本文・引用先)ごとの比率の和。1 枚は min(高さ / 幅, 1)
//             (縦長の動画や 4:5 の写真は正方形に描かれる)、2 枚のグリッドは 16:9 で 0.5625
// 同じ式を x-embed の styles.css.ts が CSS(コンテナクエリ + calc)で持つ。定数の一致は
// converters/x-embed/reserve-css-sync.test.ts が styles.css.ts のソースを読んで固定する。
//
// 係数は 9 ポストを幅 250〜550px で実測した値(./fixtures/measured.json)に合わせてある。
// 較正していない形(3 枚以上のメディア・引用先の複数メディア・リンクカード / 投票・返信・
// 編集済み・長文)は undefined を返し、呼び出し側は従来の 16rem に戻す。
// 1 つの bucket の中で本文の折り返しが何行も変わる長い文(2125922051739533660 など)は、
// 定数 1 つでは bucket の端で数十 px ずれる(reserve.test.ts に実測との差を固定してある)。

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

type QuoteLayout = {
  // 引用カードの枠 + ヘッダ(引用先の本文とメディアは別に足す)。
  basePX: number;
  fontSizePX: number;
  lineHeightPX: number;
  // 引用先の本文とメディアの間。
  mediaGapPX: number;
};

type Layout = {
  fontSizePX: number;
  lineHeightPX: number;
  // テキストもメディアも無いときの高さ(マージン 20px + ヘッダ + 日時 + アクション行)。
  basePX: number;
  // 本文とメディア(1 枚 / 2 枚グリッド)の間。
  mediaGapPX: number;
  // メディアの実際の幅 = W − mediaInsetPX(本文・引用先とも)。式は W − 51 で持つので、
  // 差 (51 − mediaInsetPX) × 比率 を fixed に足す。
  mediaInsetPX: number;
  quote: QuoteLayout;
};

// 引用カードの枠 48 / 52・引用先の本文とメディアの間 22 / 24・メディアの実幅 W − 34 / W − 36 は
// 2125922051739533660 を要素ごとに測った値(幅 300 / 450 / 550)。本文の行は 19 / 24px、
// 引用先の行は 19 / 20px ちょうどで、CJK の本文でも行の高さは増えない。mediaGapPX は 1 枚の
// メディアを持つ 5 ポストに合わせた値(グリッドの前は実測 12 / 13)。
const NARROW_LAYOUT = {
  fontSizePX: 14,
  lineHeightPX: 19,
  basePX: 210,
  mediaGapPX: 14,
  mediaInsetPX: 34,
  quote: { basePX: 48, fontSizePX: 14, lineHeightPX: 19, mediaGapPX: 22 },
} as const satisfies Layout;

const WIDE_LAYOUT = {
  fontSizePX: 20,
  lineHeightPX: 24,
  basePX: 221,
  mediaGapPX: 14,
  mediaInsetPX: 36,
  quote: { basePX: 52, fontSizePX: 15, lineHeightPX: 20, mediaGapPX: 24 },
} as const satisfies Layout;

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

// 引用カードの中の本文の折り返し幅 = W − 63。実測の行数(2125922051739533660 の 4 段落を
// 12 幅で)に合わせた実効値で、DOM で測った本文の箱(W − 56〜60)より狭い(禁則で行末が
// 早く折れる分を含む)。
const QUOTED_TEXT_INSET_PX = 63;

const CALIBRATED_MEDIA_TYPES: ReadonlySet<string> = new Set(['photo', 'video', 'animated_gif']);

// 2 枚のメディアは横並びのグリッドで、元の縦横比によらず 16:9 の箱に収まる。
const GRID_RATIO = 0.5625;

type MediaBlock = { kind: 'single'; ratio: number } | { kind: 'grid' };

type PostShape = { text: string; media: MediaBlock | undefined };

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

// 較正したメディアの枚数。本文は 1 枚か 2 枚のグリッド、引用先は 1 枚だけ。
// 2 枚グリッドの実測は写真 + 動画の 1 組(2125922051739533660)だけで、写真 2 枚や 3〜4 枚の
// グリッド(段組みが変わる)、引用先のグリッドは測っていない。外れた予約は小さすぎても
// 大きすぎてもずれを生む(大きすぎる分は ready で min-height が外れるときに詰まる)ので、
// 測っていない形は undefined にして従来の 16rem に任せる。
const MAX_OWN_MEDIA = 2;
const MAX_QUOTED_MEDIA = 1;

type MediaDetail = NonNullable<XSyndicationPostFields['mediaDetails']>[number];

const isCalibratedPost = (fields: XSyndicationPostFields, maxMedia: number): boolean => {
  if (fields.card !== undefined || fields.note_tweet !== undefined) return false;
  if (fields.in_reply_to_status_id_str !== undefined || fields.isEdited === true) return false;
  const media = fields.mediaDetails ?? [];
  if (media.length > maxMedia) return false;

  return media.every((item) => CALIBRATED_MEDIA_TYPES.has(item.type));
};

const mediaBlockOf = (media: readonly MediaDetail[]): MediaBlock | undefined => {
  const [first, second] = media;
  if (first === undefined) return undefined;
  if (second !== undefined) return { kind: 'grid' };

  // 縦長の動画や 4:5 の写真は正方形に描かれる。
  return { kind: 'single', ratio: Math.min(first.original_info.height / first.original_info.width, 1) };
};

const postShapeOf = (fields: XSyndicationPostFields, maxMedia: number): PostShape | undefined => {
  if (!isCalibratedPost(fields, maxMedia)) return undefined;

  return { text: visibleTextOf(fields), media: mediaBlockOf(fields.mediaDetails ?? []) };
};

const embedShapeOf = (post: XSyndicationPost): EmbedShape | undefined => {
  const own = postShapeOf(post, MAX_OWN_MEDIA);
  if (own === undefined) return undefined;
  if (post.quoted_tweet === undefined) return { ...own, quoted: undefined };
  const quoted = postShapeOf(post.quoted_tweet, MAX_QUOTED_MEDIA);
  if (quoted === undefined) return undefined;

  return { ...own, quoted };
};

// --- height ---------------------------------------------------------------------------

const ratioOf = (media: MediaBlock | undefined): number => {
  if (media === undefined) return 0;
  switch (media.kind) {
    case 'single':
      return media.ratio;
    case 'grid':
      return GRID_RATIO;
  }
};

// メディアのブロックの高さのうち (W − 51) × 比率 を超える分(幅の差 × 比率)と前の余白。幅によらないので fixed に入れる。
const mediaFixedPX = (media: MediaBlock | undefined, gapPX: number, layout: Layout): number => {
  if (media === undefined) return 0;

  return gapPX + (X_EMBED_MEDIA_INSET_PX - layout.mediaInsetPX) * ratioOf(media);
};

const quotedLinesOf = (text: string, layout: Layout, widgetWidth: number): number => countTextLines(text, { fontSizePX: layout.quote.fontSizePX, textWidthPX: widgetWidth - QUOTED_TEXT_INSET_PX });

/** Lines of the quoted post's text at a box width (0 without a quote; used by the calibration test). */
export const estimateQuotedTextLinesAt = (post: XSyndicationPost, boxWidthPX: number): number => {
  if (post.quoted_tweet === undefined) return 0;

  return quotedLinesOf(visibleTextOf(post.quoted_tweet), layoutAt(boxWidthPX), Math.min(boxWidthPX, X_EMBED_MAX_WIDTH_PX));
};

const quoteHeightPX = (quoted: PostShape | undefined, layout: Layout, widgetWidth: number): number => {
  if (quoted === undefined) return 0;
  const lines = quotedLinesOf(quoted.text, layout, widgetWidth);

  return layout.quote.basePX + lines * layout.quote.lineHeightPX + mediaFixedPX(quoted.media, layout.quote.mediaGapPX, layout);
};

const fixedHeightPX = (shape: EmbedShape, bucket: XEmbedBucket): number => {
  const { layout, boxWidthPX } = BUCKETS[bucket];
  const widgetWidth = Math.min(boxWidthPX, X_EMBED_MAX_WIDTH_PX);
  const lines = countTextLines(shape.text, { fontSizePX: layout.fontSizePX, textWidthPX: widgetWidth - TEXT_INSET_PX });

  return Math.round(layout.basePX + lines * layout.lineHeightPX + mediaFixedPX(shape.media, layout.mediaGapPX, layout) + quoteHeightPX(shape.quoted, layout, widgetWidth));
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
    // 本文と引用先のメディアは縦に積まれるので、比率は足し合わせる(1 を超えうる)。
    mediaRatio: Math.round((ratioOf(shape.media) + ratioOf(shape.quoted?.media)) * 10000) / 10000,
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
