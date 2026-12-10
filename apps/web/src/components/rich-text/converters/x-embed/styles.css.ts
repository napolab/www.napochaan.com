import { css } from '@styled/css';

// 標準の in-body figure と揃えるため 85% の中央寄せ + 上下マージン
// (converters/youtube-embed・upload・image-row と同じ寸法)。枠線は figure ではなく
// fallback カードに持たせる: 読み込み後の X の埋め込みは自前の角丸カードを描くので、
// figure に枠があると二重枠になる。figure は inline-size のコンテナ: target の予約高さは
// figure の幅(100cqi / @container)で決まる。
//
// data-state は <x-embed>(./element.ts)が figure に付ける:
//   - ready: ウィジェットが target に描画済み → fallback を隠し、予約高さを解放する。
//   - error: widgets.js 失敗 / 削除・非公開ポスト → fallback を残し、予約高さを 16rem に
//            戻す(ポストごとの予約はウィジェットの高さなので、カードだけには大きすぎる)。
// JS の無い訪問者には ready が来ないので、(scripting: none) でも 16rem に戻す。
// どれも詳細度 (0,2,0) 以上で、target の min-height (0,1,0) に必ず勝つ。
export const root = css({
  display: 'block',
  width: '[85%]',
  marginInline: '[auto]',
  marginBlock: '8',
  containerType: 'inline-size',
  '&[data-state="ready"] [data-x-embed-fallback]': { display: 'none' },
  '&[data-state="ready"] [data-x-embed-target]': { minHeight: '[0px]' },
  '&[data-state="error"] [data-x-embed-target]': { minHeight: '[16rem]' },
  '@media (scripting: none)': { '& [data-x-embed-target]': { minHeight: '[16rem]' } },
});

// widgets.js がポストを差し込む箱。読み込み前は fallback カードを入れておく。grid にして
// fallback カードを予約高さいっぱいに伸ばす。子(カードと widgets.js が足すポスト)は
// すべて同じマス(1 / 1)に重ねる: 別の行に積むと、ポストはカードの下に描かれてから
// ready でカードが消えた瞬間に上へ移動し、その移動そのものが layout shift になる
// (予約が高いほど移動距離も伸びる。colophon で 0.026 → 0.083 に悪化したのを実測)。
// 重ねておけばポストは最初から箱の上端にあり、後から足される方が上に描かれる。
//
// widgets.js が足すポストの外枠(.twitter-tweet)は、差し込まれた直後と整えられた後で
// 箱が変わる。そのまま置くと、外枠そのものの移動が layout shift として数えられる
// (colophon の幅 269px で 0.04、記事の幅 711px で 0.02 を実測):
//   - 直後は中の iframe が既定幅 300px のままなので、列の幅を minmax(0, 1fr) に固定して
//     列が押し広げられないようにする(押し広げられるとカードの文字も折り返し直される)。
//   - 上下 10px の margin は後から付くので、最初から同じ値を置いて外枠を動かさない。
//     予約高さの実測値はこの 20px を含んでいる。
//   - 横方向: 直後の外枠は grid に引き伸ばされて箱の幅いっぱいに置かれ、数 ms 後に
//     幅 100%・最大 550px・左右 auto で中央寄せされる。広い箱ではこの横移動だけで
//     layout shift になる(中の iframe がまだ 0×0 で隠れていても数えられる)。同じ値を
//     最初から置いて、外枠を最終位置に出す。550px は @utils/x-embed/reserve の
//     X_EMBED_MAX_WIDTH_PX と同じ値(./reserve-css-sync.test.ts が固定する)。
//
// 予約高さ: <x-embed> に data-reserve があれば、SSR で X の syndication データから見積もった
// そのポストの高さ(./x-embed.astro が --x-embed-fixed-{phone,narrow,mid,wide} と
// --x-embed-media-ratio を style で渡す):
//   fixed[bucket] + (min(箱の幅, 550px) − 51px) × media-ratio
//   bucket: 箱の幅 < 300px → phone / 300〜360px → narrow / 360〜500px → mid / 500px 以上 → wide
// 式と定数は @utils/x-embed/reserve の xEmbedReserveAt と 1:1。Panda は静的抽出で定数を
// import できないので、./reserve-css-sync.test.ts がこのソースを読んで一致を固定する。
// 4 つの @container は互いに排他(どれにも当たらなければ予約は無効値になり 16rem に戻る)。
// 予約は min-height ではなくカスタムプロパティとして渡すので、ready / error / no-JS の
// min-height と詳細度で競合しない。
//
// 予約が無い(取得失敗・未較正の形)ときは 16rem(256px)= conversation:'none' のテキストの
// みの短いポストを幅 550px で描いたときのおおよその高さ。
export const target = css({
  display: 'grid',
  minHeight: '[var(--x-embed-reserve, 16rem)]',
  gridTemplateColumns: '[minmax(0, 1fr)]',
  '& > *': { gridArea: '[1 / 1]' },
  '& > :not([data-x-embed-fallback])': { width: '[100%]', maxWidth: '[550px]', marginInline: '[auto]', marginBlock: '[10px]' },
  '[data-reserve] &': {
    '--x-embed-reserve': 'calc(var(--x-embed-fixed) + (min(100cqi, 550px) - 51px) * var(--x-embed-media-ratio))',
    '@container (width < 300px)': { '--x-embed-fixed': 'var(--x-embed-fixed-phone)' },
    '@container (300px <= width < 360px)': { '--x-embed-fixed': 'var(--x-embed-fixed-narrow)' },
    '@container (360px <= width < 500px)': { '--x-embed-fixed': 'var(--x-embed-fixed-mid)' },
    '@container (width >= 500px)': { '--x-embed-fixed': 'var(--x-embed-fixed-wide)' },
  },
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
