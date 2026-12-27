import { Hono } from 'hono';

import { notFound } from '../../responses';
import { resolveByteRange } from './byte-range/index';

import type { ByteRange, CMSServices, MediaFile, MediaStat } from '../../../services/index';
import type { Context } from 'hono';

const representationHeaders = (stat: MediaStat) => ({ 'Content-Type': stat.contentType, ETag: stat.etag, 'Accept-Ranges': 'bytes' });

const fullResponse = (file: MediaFile): Response => new Response(file.body, { status: 200, headers: { ...representationHeaders(file), 'Content-Length': `${file.size}` } });

const partialResponse = (file: MediaFile, { start, end }: ByteRange): Response =>
  new Response(file.body, {
    status: 206,
    headers: { ...representationHeaders(file), 'Content-Length': `${end - start + 1}`, 'Content-Range': `bytes ${start}-${end}/${file.size}` },
  });

const unsatisfiableResponse = (size: number): Response => new Response(null, { status: 416, headers: { 'Accept-Ranges': 'bytes', 'Content-Range': `bytes */${size}` } });

const serveFull = async (c: Context, media: CMSServices['media'], filename: string): Promise<Response> => {
  const file = await media.file(filename);

  return file === undefined ? notFound(c) : fullResponse(file);
};

const servePartial = async (c: Context, media: CMSServices['media'], filename: string, stat: MediaStat, range: ByteRange): Promise<Response> => {
  const file = await media.file(filename, range);
  if (file === undefined) return notFound(c);
  if (file.etag === stat.etag) return partialResponse(file, range);

  // Replaced since `stat`: the range was computed for another object.
  await file.body.cancel();
  return serveFull(c, media, filename);
};

export const mediaRoute = (services: CMSServices) =>
  new Hono().get('/:filename', async (c) => {
    const filename = c.req.param('filename');
    const range = c.req.header('Range');
    // Range is only defined for GET (RFC 9110 14.2); this handler also answers HEAD.
    if (range === undefined || c.req.method !== 'GET') return serveFull(c, services.media, filename);

    const stat = await services.media.stat(filename);
    if (stat === undefined) return notFound(c);

    const resolution = resolveByteRange({ range, ifRange: c.req.header('If-Range') }, stat);
    switch (resolution.kind) {
      case 'full':
        return serveFull(c, services.media, filename);
      case 'partial':
        return servePartial(c, services.media, filename, stat, resolution.range);
      case 'unsatisfiable':
        return unsatisfiableResponse(stat.size);
    }
  });
