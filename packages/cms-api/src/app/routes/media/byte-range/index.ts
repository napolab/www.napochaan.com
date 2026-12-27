import type { ByteRange, MediaStat } from '../../../../services/index';

export type RangeRequest = { range: string | undefined; ifRange: string | undefined };

export type RangeResolution = { kind: 'full' } | { kind: 'partial'; range: ByteRange } | { kind: 'unsatisfiable' };

const FULL: RangeResolution = { kind: 'full' };
const UNSATISFIABLE: RangeResolution = { kind: 'unsatisfiable' };

// One `first-last` / `first-` / `-suffix` spec. Range unit names are case-insensitive.
const SINGLE_BYTE_RANGE = /^bytes=(\d*)-(\d*)$/i;

// If-Range compares strongly (RFC 9110 13.1.5): a weak validator never matches, and an
// HTTP-date cannot match because media responses carry no Last-Modified.
const isCurrent = (ifRange: string | undefined, etag: string): boolean => ifRange === undefined || (ifRange === etag && !etag.startsWith('W/'));

const resolveSuffix = (length: number, size: number): RangeResolution => {
  if (length === 0) return UNSATISFIABLE;

  return { kind: 'partial', range: { start: Math.max(size - length, 0), end: size - 1 } };
};

const resolveFrom = (start: number, last: string, size: number): RangeResolution => {
  const end = last === '' ? size - 1 : parseInt(last, 10);
  if (last !== '' && end < start) return FULL;
  if (start >= size) return UNSATISFIABLE;

  return { kind: 'partial', range: { start, end: Math.min(end, size - 1) } };
};

// Decides what a GET with `Range` gets. Anything the server may ignore (malformed,
// multi-range, another unit, a stale If-Range) is the full representation. Pure.
export const resolveByteRange = ({ range, ifRange }: RangeRequest, { size, etag }: Pick<MediaStat, 'size' | 'etag'>): RangeResolution => {
  if (range === undefined || size === 0) return FULL;
  if (!isCurrent(ifRange, etag)) return FULL;

  const [, first, last] = SINGLE_BYTE_RANGE.exec(range) ?? [];
  if (first === undefined || last === undefined) return FULL;
  if (first !== '') return resolveFrom(parseInt(first, 10), last, size);
  if (last === '') return FULL;

  return resolveSuffix(parseInt(last, 10), size);
};
