import { css } from '@styled/css';

// 本文中の埋め込みと揃える(converters/youtube-embed と同じ 85% 中央寄せ・枠・16:9)。
export const root = css({
  display: 'block',
  width: '[85%]',
  marginInline: '[auto]',
  marginBlock: '8',
  borderWidth: 'default',
  borderStyle: 'solid',
  borderColor: 'fg.default',
});

export const frame = css({
  position: 'relative',
  width: 'full',
  aspectRatio: '[16 / 9]',
  display: 'block',
  bg: 'bg.subtle',
  overflow: 'hidden',
});

// 縦動画も切り抜かず、枠の中に全体を収める。
export const video = css({
  position: 'absolute',
  inset: '0',
  width: 'full',
  height: 'full',
  display: 'block',
  objectFit: 'contain',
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
