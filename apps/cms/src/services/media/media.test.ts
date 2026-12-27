import { describe, expect, it, vi } from 'vitest';

import { createMediaService } from './index';

const stream = () => new ReadableStream<Uint8Array>();

const fakeBucket = (object: unknown) => {
  const get = vi.fn(async () => object);
  const head = vi.fn(async () => object);
  return { bucket: { get, head } as unknown as R2Bucket, get, head };
};

describe('createMediaService', () => {
  it('returns undefined for a missing object', async () => {
    const { bucket } = fakeBucket(null);

    expect(await createMediaService(bucket).file('nope.png')).toBeUndefined();
  });

  it('maps R2 metadata to MediaFile and uses the bare filename as key', async () => {
    const body = stream();
    const { bucket, get } = fakeBucket({ body, size: 42, httpEtag: '"abc"', httpMetadata: { contentType: 'image/png' } });

    const file = await createMediaService(bucket).file('a.png');

    expect(get).toHaveBeenCalledWith('a.png');
    expect(file).toEqual({ body, contentType: 'image/png', size: 42, etag: '"abc"' });
  });

  it('falls back to application/octet-stream without contentType', async () => {
    const { bucket } = fakeBucket({ body: stream(), size: 1, httpEtag: '"e"', httpMetadata: {} });

    expect((await createMediaService(bucket).file('a.bin'))?.contentType).toBe('application/octet-stream');
  });

  it('reads only the requested range and keeps the full object size', async () => {
    const body = stream();
    const { bucket, get } = fakeBucket({ body, size: 100, httpEtag: '"abc"', httpMetadata: { contentType: 'video/mp4' } });

    const file = await createMediaService(bucket).file('a.mp4', { start: 10, end: 19 });

    expect(get).toHaveBeenCalledWith('a.mp4', { range: { offset: 10, length: 10 } });
    expect(file).toEqual({ body, contentType: 'video/mp4', size: 100, etag: '"abc"' });
  });

  it('stats an object without reading its body', async () => {
    const { bucket, get, head } = fakeBucket({ size: 100, httpEtag: '"abc"', httpMetadata: { contentType: 'video/mp4' } });

    expect(await createMediaService(bucket).stat('a.mp4')).toEqual({ contentType: 'video/mp4', size: 100, etag: '"abc"' });
    expect(head).toHaveBeenCalledWith('a.mp4');
    expect(get).not.toHaveBeenCalled();
  });

  it('returns undefined when the object to stat is missing', async () => {
    const { bucket } = fakeBucket(null);

    expect(await createMediaService(bucket).stat('nope.mp4')).toBeUndefined();
  });

  it('never touches R2 for an unsafe filename', async () => {
    const { bucket, get, head } = fakeBucket({ body: stream(), size: 1, httpEtag: 'e' });

    expect(await createMediaService(bucket).file('../secret')).toBeUndefined();
    expect(await createMediaService(bucket).stat('../secret')).toBeUndefined();
    expect(get).not.toHaveBeenCalled();
    expect(head).not.toHaveBeenCalled();
  });
});
