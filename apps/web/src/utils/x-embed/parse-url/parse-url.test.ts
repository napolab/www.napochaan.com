import { describe, expect, it } from 'vitest';

import { parseXPostURL } from '.';

describe('parseXPostURL', () => {
  it('accepts the canonical x.com status URL', () => {
    expect(parseXPostURL('https://x.com/jack/status/20')).toEqual({ statusID: '20', screenName: 'jack' });
  });

  it.each(['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com'])('accepts the %s host', (host) => {
    expect(parseXPostURL(`https://${host}/jack/status/20`)).toEqual({ statusID: '20', screenName: 'jack' });
  });

  it('keeps a 19-digit status id as a string without losing precision', () => {
    expect(parseXPostURL('https://x.com/jack/status/1234567890123456789')?.statusID).toBe('1234567890123456789');
  });

  it('accepts the /i/status/<id> form without a screen name', () => {
    expect(parseXPostURL('https://x.com/i/status/20')).toEqual({ statusID: '20', screenName: undefined });
  });

  it('accepts the /i/web/status/<id> form without a screen name', () => {
    expect(parseXPostURL('https://twitter.com/i/web/status/20')).toEqual({ statusID: '20', screenName: undefined });
  });

  it('ignores the query string and the hash', () => {
    expect(parseXPostURL('https://x.com/jack/status/20?s=20&t=abc#top')).toEqual({ statusID: '20', screenName: 'jack' });
  });

  it('accepts trailing media segments (/photo/1, /video/1) and a trailing slash', () => {
    expect(parseXPostURL('https://x.com/jack/status/20/photo/1')).toEqual({ statusID: '20', screenName: 'jack' });
    expect(parseXPostURL('https://x.com/jack/status/20/video/1')).toEqual({ statusID: '20', screenName: 'jack' });
    expect(parseXPostURL('https://x.com/jack/status/20/')).toEqual({ statusID: '20', screenName: 'jack' });
  });

  it('accepts screen names with underscores and digits, up to 15 chars', () => {
    expect(parseXPostURL('https://x.com/_a_/status/1')).toEqual({ statusID: '1', screenName: '_a_' });
    expect(parseXPostURL('https://x.com/abcdefghij_1234/status/1')?.screenName).toBe('abcdefghij_1234');
  });

  it('trims surrounding whitespace', () => {
    expect(parseXPostURL('  https://x.com/jack/status/20  ')).toEqual({ statusID: '20', screenName: 'jack' });
  });

  it('rejects an empty or whitespace-only string', () => {
    expect(parseXPostURL('')).toBeUndefined();
    expect(parseXPostURL('   ')).toBeUndefined();
  });

  it('rejects a string that is not a URL', () => {
    expect(parseXPostURL('jack/status/20')).toBeUndefined();
  });

  it('rejects http (non-https) URLs', () => {
    expect(parseXPostURL('http://x.com/jack/status/20')).toBeUndefined();
  });

  it('rejects other hosts', () => {
    expect(parseXPostURL('https://example.com/jack/status/20')).toBeUndefined();
    expect(parseXPostURL('https://fxtwitter.com/jack/status/20')).toBeUndefined();
  });

  it('rejects a screen name longer than 15 chars or with invalid characters', () => {
    expect(parseXPostURL('https://x.com/abcdefghij_12345/status/1')).toBeUndefined();
    expect(parseXPostURL('https://x.com/ja-ck/status/1')).toBeUndefined();
  });

  it('rejects a non-numeric or over-long status id', () => {
    expect(parseXPostURL('https://x.com/jack/status/abc')).toBeUndefined();
    expect(parseXPostURL('https://x.com/jack/status/12345678901234567890')).toBeUndefined();
  });

  it('rejects profile and non-status paths', () => {
    expect(parseXPostURL('https://x.com/jack')).toBeUndefined();
    expect(parseXPostURL('https://x.com/jack/likes/20')).toBeUndefined();
    expect(parseXPostURL('https://x.com/jack/status')).toBeUndefined();
    expect(parseXPostURL('https://x.com/i/web/20')).toBeUndefined();
  });
});
