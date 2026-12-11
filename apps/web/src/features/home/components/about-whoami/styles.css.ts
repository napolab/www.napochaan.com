import { css } from '@styled/css';

export const root = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 'block',
});

export const who = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 'element',
  padding: 'block',
  fontFamily: 'mono',
  fontVariationSettings: '"wght" 600',
  fontSize: 'sm',
  lineHeight: 'snug',
  color: 'fg.default',
  backgroundColor: 'bg.subtle',
  borderWidth: 'default',
  borderStyle: 'solid',
  borderColor: 'border.default',
});

export const prompt = css({
  fontFamily: 'mono',
  fontVariationSettings: '"wght" 600',
  fontSize: 'sm',
  color: 'accent.text',
});

export const row = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'baseline',
  gap: 'inline',
});

export const key = css({
  flex: 'none',
  width: '[7ch]',
  fontFamily: 'mono',
  fontVariationSettings: '"wght" 600',
  fontSize: 'sm',
  color: 'fg.muted',
});

export const value = css({
  fontFamily: 'mono',
  fontVariationSettings: '"wght" 600',
  fontSize: 'sm',
  color: 'fg.default',
});

// A closing paragraph under the rows: a hairline rule and breathing room set it apart as
// a statement rather than another key/value row. Same measure as the hero lead.
export const statement = css({
  margin: '0',
  paddingTop: 'element',
  borderTopWidth: 'default',
  borderTopStyle: 'solid',
  borderTopColor: 'border.default',
  // Inherits the block's mono face; only the size and leading change for reading.
  fontSize: { base: 'sm', desktop: 'md' },
  lineHeight: 'body',
  color: 'fg.muted',
  maxWidth: '[54ch]',
});
