import { describe, expect, it } from 'vitest';

import { extractVideos } from './index';

import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

const body = (...children: unknown[]): SerializedEditorState => JSON.parse(JSON.stringify({ root: { type: 'root', children } }));

const upload = (value: unknown, fields?: unknown) => ({ type: 'upload', value, ...(fields === undefined ? {} : { fields }) });

describe('extractVideos', () => {
  it('returns nothing for an absent or video-less body', () => {
    expect(extractVideos(undefined)).toEqual([]);
    expect(extractVideos(body({ type: 'paragraph', children: [] }))).toEqual([]);
    expect(extractVideos(body(upload({ url: '/a.png', mimeType: 'image/png' })))).toEqual([]);
  });

  it('skips uploads that are unpopulated or lack url / mimeType', () => {
    expect(extractVideos(body(upload('id-1'), upload({ mimeType: 'video/mp4' }), upload({ url: '/a.mp4' }), upload(null)))).toEqual([]);
  });

  it('prefers the caption, then alt, for name and description', () => {
    const videos = extractVideos(
      body(
        upload({ url: '/a.mp4', mimeType: 'video/mp4', alt: 'alt a' }, { caption: 'caption a' }),
        upload({ url: '/b.webm', mimeType: 'video/webm', alt: 'alt b' }),
        upload({ url: '/c.mp4', mimeType: 'video/mp4', alt: '' }, { caption: '' }),
      ),
    );
    expect(videos).toEqual([{ url: '/a.mp4', name: 'caption a', description: 'caption a' }, { url: '/b.webm', name: 'alt b', description: 'alt b' }, { url: '/c.mp4' }]);
  });

  it('reads uploadDate from createdAt, else updatedAt, ignoring non-ISO values', () => {
    const videos = extractVideos(
      body(
        upload({ url: '/a.mp4', mimeType: 'video/mp4', createdAt: '2026-01-02T03:04:05.000Z', updatedAt: '2026-02-02T00:00:00.000Z' }),
        upload({ url: '/b.mp4', mimeType: 'video/mp4', updatedAt: '2026-02-02T00:00:00.000Z' }),
        upload({ url: '/c.mp4', mimeType: 'video/mp4', createdAt: 'nope' }),
      ),
    );
    expect(videos.map((video) => video.uploadDate)).toEqual(['2026-01-02T03:04:05.000Z', '2026-02-02T00:00:00.000Z', undefined]);
  });

  it('walks nested nodes in document order and keeps only the first of a repeated url', () => {
    const videos = extractVideos(
      body(
        { type: 'paragraph', children: [upload({ url: '/a.mp4', mimeType: 'video/mp4' })] },
        { type: 'quote', children: [{ type: 'paragraph', children: [upload({ url: '/b.mp4', mimeType: 'video/mp4' })] }] },
        upload({ url: '/a.mp4', mimeType: 'video/mp4', alt: 'dup' }),
      ),
    );
    expect(videos.map((video) => video.url)).toEqual(['/a.mp4', '/b.mp4']);
    expect(videos[0]?.name).toBeUndefined();
  });
});
