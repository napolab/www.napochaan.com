import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

const upload = (value: unknown, fields?: unknown) => ({ type: 'upload', value, ...(fields === undefined ? {} : { fields }) });

const movie = { url: '/api/media/file/movie.mp4', mimeType: 'video/mp4', alt: 'movie alt', createdAt: '2026-03-04T05:06:07.000Z' };

// A body with two uploaded videos (one repeated) and an image: exactly two VideoObjects.
export const videoBody: SerializedEditorState = JSON.parse(
  JSON.stringify({
    root: {
      type: 'root',
      children: [
        { type: 'paragraph', children: [{ type: 'text', text: 'lead' }] },
        upload(movie, { caption: 'movie caption' }),
        upload({ url: '/api/media/file/clip.webm', mimeType: 'video/webm' }),
        upload(movie),
        upload({ url: '/api/media/file/pic.png', mimeType: 'image/png', width: 10, height: 10 }),
      ],
      direction: 'ltr',
      format: '',
      indent: 0,
      version: 1,
    },
  }),
);

type VideoNode = { '@type'?: string; name?: string; description?: string; uploadDate?: string; contentUrl?: string; thumbnailUrl?: string };

// The two expected nodes for a page whose og image / title / description / date are given.
export const expectedVideoNodes = (page: { image: string; title: string; description: string; date: string }): VideoNode[] => [
  {
    '@type': 'VideoObject',
    name: 'movie caption',
    description: 'movie caption',
    uploadDate: '2026-03-04T05:06:07.000Z',
    contentUrl: 'http://localhost:8788/api/media/file/movie.mp4',
    thumbnailUrl: page.image,
  },
  {
    '@type': 'VideoObject',
    name: page.title,
    description: page.description,
    uploadDate: `${page.date}T00:00:00+09:00`,
    contentUrl: 'http://localhost:8788/api/media/file/clip.webm',
    thumbnailUrl: page.image,
  },
];
