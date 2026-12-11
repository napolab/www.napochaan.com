import { css } from '@styled/css';

export const root = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: 'element',
});

export const note = css({
  fontFamily: 'mono',
  fontSize: 'sm',
  color: 'fg.muted',
  margin: '0',
});

// Secondary route for visitors without X; sits on its own line under the DM button.
export const alt = css({
  flexBasis: 'full',
  fontFamily: 'mono',
  fontSize: 'sm',
  color: 'fg.muted',
  margin: '0',
});
