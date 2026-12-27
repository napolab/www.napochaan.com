import { toMediaKey } from './media-key';

import type { ByteRange, CMSServices, MediaStat } from '@napochaan/cms-api/services';

const toStat = (object: R2Object): MediaStat => ({
  contentType: object.httpMetadata?.contentType ?? 'application/octet-stream',
  size: object.size,
  etag: object.httpEtag,
});

const toR2Range = ({ start, end }: ByteRange): R2Range => ({ offset: start, length: end - start + 1 });

const getObject = (bucket: R2Bucket, key: string, range: ByteRange | undefined): Promise<R2ObjectBody | null> => (range === undefined ? bucket.get(key) : bucket.get(key, { range: toR2Range(range) }));

export const createMediaService = (bucket: R2Bucket): CMSServices['media'] => ({
  async stat(filename) {
    const key = toMediaKey(filename);
    if (key === undefined) return undefined;

    const object = await bucket.head(key);

    return object === null ? undefined : toStat(object);
  },

  async file(filename, range) {
    const key = toMediaKey(filename);
    if (key === undefined) return undefined;

    const object = await getObject(bucket, key, range);
    if (!object) return undefined;

    return { ...toStat(object), body: object.body };
  },
});
