import { render } from 'vitest-browser-react';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';

import { UploadVideoFigure } from './index';

const video = { src: '/api/media/file/live.mp4', label: 'ライブの様子', caption: '渋谷にて' };

describe('UploadVideoFigure', () => {
  it('renders a native player that waits for the visitor', async () => {
    const { container } = await render(<UploadVideoFigure {...video} />);
    const player = container.querySelector('video');
    expect(player?.controls).toBe(true);
    expect(player?.autoplay).toBe(false);
    expect(player?.loop).toBe(false);
    expect(player?.hasAttribute('playsinline')).toBe(true);
    expect(player?.getAttribute('preload')).toBe('metadata');
  });

  it('seeks just past zero so iOS paints a first frame', async () => {
    const { container } = await render(<UploadVideoFigure {...video} />);
    expect(container.querySelector('video')?.getAttribute('src')).toBe('/api/media/file/live.mp4#t=0.001');
  });

  it('names the player and shows the caption', async () => {
    const { container } = await render(<UploadVideoFigure {...video} />);
    await expect.element(page.getByLabelText('ライブの様子')).toBeInTheDocument();
    expect(container.querySelector('figure > figcaption')?.textContent).toBe('渋谷にて');
  });

  it('omits the figcaption without a caption', async () => {
    const { container } = await render(<UploadVideoFigure {...video} caption={undefined} />);
    expect(container.querySelector('figcaption')).toBeNull();
  });
});
