import { css } from '@styled/css';

// 標準の in-body figure と揃えるため 85% の中央寄せ + 上下マージン
// (converters/youtube-embed・upload・image-row と同じ寸法)。枠線は figure ではなく
// fallback カードに持たせる: 読み込み後の X の埋め込みは自前の角丸カードを描くので、
// figure に枠があると二重枠になる。
//
// data-state は <x-embed>(./element.ts)が figure に付ける:
//   - ready: ウィジェットが target に描画済み → fallback を隠し、予約高さを解放する。
//   - error: widgets.js 失敗 / 削除・非公開ポスト → fallback を残す(予約高さもそのまま、
//            カードが予約高さいっぱいに伸びるのでレイアウトは動かない)。
export const root = css({
  display: 'block',
  width: '[85%]',
  marginInline: '[auto]',
  marginBlock: '8',
  '&[data-state="ready"] [data-x-embed-fallback]': { display: 'none' },
  '&[data-state="ready"] [data-x-embed-target]': { minHeight: '[0px]' },
});

// widgets.js がポストを差し込む箱。読み込み前は fallback カードを入れておく。
// min-height 16rem(256px)= conversation:'none' のテキストのみの短いポストを幅 550px で
// 描いたときのおおよその高さ(ヘッダ + 本文数行 + 日時 + アクション行)。最も多いケースの
// 高さを先に確保して、カード → ウィジェットの差し替えで起きる layout shift を小さくする
// (画像付きポストはこれより伸びる)。grid にして fallback カードを予約高さいっぱいに伸ばす。
export const target = css({
  display: 'grid',
  minHeight: '[16rem]',
});

// 単独でも成立するリンクカード: hairline ではなく youtube の枠と同じ実線の枠、
// 中央にラベル + ポストのパス。本文リンクと同じく hover で accent の塗りを出す。
export const fallback = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '2',
  px: 'element',
  py: '6',
  borderWidth: 'default',
  borderStyle: 'solid',
  borderColor: 'fg.default',
  bg: 'bg.subtle',
  color: 'fg.default',
  textAlign: 'center',
  _hover: { bg: 'accent.solid', color: 'fg.onSolid' },
});

export const label = css({
  fontSize: 'md',
  fontVariationSettings: '"wght" 600',
  textDecorationLine: 'underline',
  textUnderlineOffset: '[2px]',
});

export const path = css({
  fontFamily: 'mono',
  fontSize: 'xs',
  lineHeight: 'snug',
  wordBreak: 'break-all',
});

// figcaption は youtube-embed と同じルック(mono / muted / hairline separator)。
export const caption = css({
  display: 'block',
  fontFamily: 'mono',
  fontVariationSettings: '"wght" 600',
  fontSize: 'xs',
  lineHeight: 'snug',
  color: 'fg.muted',
  px: 'element',
  py: '2',
  borderTopWidth: 'hairline',
  borderTopStyle: 'dashed',
  borderTopColor: 'border.subtle',
});

// The <x-embed> custom element (x-embed.astro) is a pure wrapper: no box, so the
// figure stays the rich-text container's laid-out child. A class so it applies before
// the element upgrades.
export const element = css({ display: 'contents' });
