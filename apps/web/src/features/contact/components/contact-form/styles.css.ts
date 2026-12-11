import { css } from '@styled/css';

export const form = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 'block',
});

export const actions = css({
  display: 'flex',
  justifyContent: 'flex-end',
});

// Turnstile widget host — flexible size fills the column; min-height reserves
// space so the layout does not shift when the challenge mounts.
export const turnstile = css({
  minHeight: '[65px]',
});

// General (non-field) error banner — danger left bar marks the whole-form failure.
export const formError = css({
  paddingLeft: 'element',
  fontFamily: 'mono',
  fontVariationSettings: '"wght" 600',
  fontSize: 'sm',
  color: 'danger.text',
  borderLeftWidth: 'strong',
  borderLeftStyle: 'solid',
  borderLeftColor: 'danger.solid',
});

// Calm confirmation block — accent left bar, mono copy, generous padding.
export const success = css({
  padding: 'block',
  fontFamily: 'mono',
  fontVariationSettings: '"wght" 600',
  fontSize: 'md',
  color: 'fg.default',
  borderLeftWidth: 'strong',
  borderLeftStyle: 'solid',
  borderLeftColor: 'accent.border',
});

// Topic chooser: a radio group drawn as hairline chips. Not submitted (no `name`), it only
// tunes the message placeholder.
export const topics = css({
  display: 'flex',
  flexDirection: 'column',
  gap: 'inline',
});

export const topicsLabel = css({
  fontFamily: 'mono',
  fontVariationSettings: '"wght" 600',
  fontSize: 'sm',
  color: 'fg.muted',
});

export const topicList = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: 'inline',
});

export const topic = css({
  display: 'inline-flex',
  alignItems: 'center',
  minH: 'targetComfortable',
  px: '3',
  fontFamily: 'mono',
  fontSize: 'sm',
  color: 'fg.default',
  borderWidth: 'hairline',
  borderStyle: 'solid',
  borderColor: 'border.default',
  borderRadius: 'none',
  cursor: 'pointer',
  _hover: { borderColor: 'fg.default' },
  _focusVisible: { layerStyle: 'focusRing' },
  '&[data-selected]': { borderColor: 'accent.solid', bg: 'accent.solid', color: 'fg.onSolid' },
});
