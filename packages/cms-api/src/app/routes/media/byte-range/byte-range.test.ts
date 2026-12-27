import { describe, expect, it } from 'vitest';

import { resolveByteRange } from './index';

const etag = '"abc"';
const resolve = (range: string | undefined, size = 100, ifRange?: string) => resolveByteRange({ range, ifRange }, { size, etag });

describe('resolveByteRange', () => {
  it('serves the full representation without a Range header', () => {
    expect(resolve(undefined)).toEqual({ kind: 'full' });
  });

  it.each([
    ['bytes=0-9', { start: 0, end: 9 }],
    ['bytes=10-10', { start: 10, end: 10 }],
    ['bytes=0-', { start: 0, end: 99 }],
    ['bytes=90-', { start: 90, end: 99 }],
    ['bytes=90-1000', { start: 90, end: 99 }],
    ['bytes=-1', { start: 99, end: 99 }],
    ['bytes=-30', { start: 70, end: 99 }],
    ['bytes=-1000', { start: 0, end: 99 }],
    ['Bytes=0-9', { start: 0, end: 9 }],
  ])('resolves %s to an inclusive range', (range, expected) => {
    expect(resolve(range)).toEqual({ kind: 'partial', range: expected });
  });

  it.each(['bytes=100-', 'bytes=100-200', 'bytes=-0'])('reports %s as unsatisfiable for 100 bytes', (range) => {
    expect(resolve(range)).toEqual({ kind: 'unsatisfiable' });
  });

  it.each(['bytes=', 'bytes=-', 'bytes=9-0', 'bytes=a-b', 'bytes=1.5-3', 'bytes 0-9', '0-9', 'items=0-9', 'bytes=0-9,20-29', 'bytes=0-9x', ''])(
    'ignores %j (malformed, multi-range or not bytes)',
    (range) => {
      expect(resolve(range)).toEqual({ kind: 'full' });
    },
  );

  it('ignores Range on an empty representation', () => {
    expect(resolve('bytes=0-', 0)).toEqual({ kind: 'full' });
  });

  it('applies the range when If-Range carries the current ETag', () => {
    expect(resolve('bytes=0-9', 100, etag)).toEqual({ kind: 'partial', range: { start: 0, end: 9 } });
  });

  // If-Range needs a strong comparison, so a weak validator never matches (RFC 9110 13.1.5).
  it.each(['"old"', 'W/"abc"', 'Wed, 21 Oct 2026 07:28:00 GMT'])('serves the full representation when If-Range is %j', (ifRange) => {
    expect(resolve('bytes=0-9', 100, ifRange)).toEqual({ kind: 'full' });
  });

  it('never matches If-Range against a weak current ETag', () => {
    expect(resolveByteRange({ range: 'bytes=0-9', ifRange: 'W/"abc"' }, { size: 100, etag: 'W/"abc"' })).toEqual({ kind: 'full' });
  });

  it('checks If-Range before satisfiability', () => {
    expect(resolve('bytes=500-', 100, '"old"')).toEqual({ kind: 'full' });
  });
});
