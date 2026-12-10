import { describe, expect, it } from 'vitest';

import { parseXPostURL } from '.';

// 19 桁(Number の安全整数域 2^53 を超える)の実在しうる tweet ID。
const ID = '1234567890123456789';

describe('parseXPostURL: accepted forms', () => {
  it('accepts the canonical x.com status URL', () => {
    expect(parseXPostURL(`https://x.com/naporitan/status/${ID}`)).toEqual({ statusID: ID, screenName: 'naporitan' });
  });

  it('accepts every allowed host (x.com / twitter.com, www. / mobile. variants)', () => {
    for (const host of ['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com']) {
      expect(parseXPostURL(`https://${host}/naporitan/status/${ID}`)).toEqual({ statusID: ID, screenName: 'naporitan' });
    }
  });

  it('keeps the status ID as a string without losing precision (never parsed as a number)', () => {
    const result = parseXPostURL(`https://x.com/naporitan/status/${ID}`);
    expect(result?.statusID).toBe(ID);
    expect(typeof result?.statusID).toBe('string');
  });

  it('accepts a 1-digit status ID', () => {
    expect(parseXPostURL('https://x.com/naporitan/status/1')).toEqual({ statusID: '1', screenName: 'naporitan' });
  });

  it('ignores the query string and hash', () => {
    expect(parseXPostURL(`https://x.com/naporitan/status/${ID}?s=20&t=abc_DEF`)).toEqual({ statusID: ID, screenName: 'naporitan' });
    expect(parseXPostURL(`https://x.com/naporitan/status/${ID}#m`)).toEqual({ statusID: ID, screenName: 'naporitan' });
  });

  it('accepts a trailing slash and trailing media segments (/photo/1, /video/1)', () => {
    expect(parseXPostURL(`https://x.com/naporitan/status/${ID}/`)).toEqual({ statusID: ID, screenName: 'naporitan' });
    expect(parseXPostURL(`https://x.com/naporitan/status/${ID}/photo/1`)).toEqual({ statusID: ID, screenName: 'naporitan' });
    expect(parseXPostURL(`https://twitter.com/naporitan/status/${ID}/video/1`)).toEqual({ statusID: ID, screenName: 'naporitan' });
  });

  it('accepts screen names with underscores and up to 15 chars', () => {
    expect(parseXPostURL(`https://x.com/_na_po_/status/${ID}`)).toEqual({ statusID: ID, screenName: '_na_po_' });
    expect(parseXPostURL(`https://x.com/abcdefghijklmno/status/${ID}`)).toEqual({ statusID: ID, screenName: 'abcdefghijklmno' });
  });

  it('accepts the handle-less /i/status/<id> form with screenName undefined', () => {
    expect(parseXPostURL(`https://x.com/i/status/${ID}`)).toEqual({ statusID: ID, screenName: undefined });
  });

  it('accepts the handle-less /i/web/status/<id> form with screenName undefined', () => {
    expect(parseXPostURL(`https://twitter.com/i/web/status/${ID}`)).toEqual({ statusID: ID, screenName: undefined });
  });

  it('treats an uppercase "I" as an ordinary screen name (only lowercase "i" is the handle-less prefix)', () => {
    expect(parseXPostURL(`https://x.com/I/status/${ID}`)).toEqual({ statusID: ID, screenName: 'I' });
  });

  it('trims surrounding whitespace before parsing', () => {
    expect(parseXPostURL(`  https://x.com/naporitan/status/${ID}  `)).toEqual({ statusID: ID, screenName: 'naporitan' });
  });
});

describe('parseXPostURL: rejected forms', () => {
  it('rejects an empty or whitespace-only string', () => {
    expect(parseXPostURL('')).toBeUndefined();
    expect(parseXPostURL('   ')).toBeUndefined();
  });

  it('rejects a malformed URL string and a bare id', () => {
    expect(parseXPostURL('not a url')).toBeUndefined();
    expect(parseXPostURL(ID)).toBeUndefined();
  });

  it('rejects http (non-https) URLs', () => {
    expect(parseXPostURL(`http://x.com/naporitan/status/${ID}`)).toBeUndefined();
  });

  it('rejects non-X hosts (including look-alikes)', () => {
    expect(parseXPostURL(`https://example.com/naporitan/status/${ID}`)).toBeUndefined();
    expect(parseXPostURL(`https://x.com.evil.example/naporitan/status/${ID}`)).toBeUndefined();
    expect(parseXPostURL(`https://m.twitter.com/naporitan/status/${ID}`)).toBeUndefined();
  });

  it('rejects a status ID longer than 19 digits', () => {
    expect(parseXPostURL('https://x.com/naporitan/status/12345678901234567890')).toBeUndefined();
  });

  it('rejects a non-numeric status ID', () => {
    expect(parseXPostURL('https://x.com/naporitan/status/abc')).toBeUndefined();
    expect(parseXPostURL('https://x.com/naporitan/status/12a')).toBeUndefined();
  });

  it('rejects a path without a screen name (/status/<id>)', () => {
    expect(parseXPostURL(`https://x.com/status/${ID}`)).toBeUndefined();
  });

  it('rejects a screen name longer than 15 chars or with disallowed characters', () => {
    expect(parseXPostURL(`https://x.com/abcdefghijklmnop/status/${ID}`)).toBeUndefined();
    expect(parseXPostURL(`https://x.com/na-po/status/${ID}`)).toBeUndefined();
    expect(parseXPostURL(`https://x.com/*ab*/status/${ID}`)).toBeUndefined();
  });

  it('rejects a capitalised "Status" segment', () => {
    expect(parseXPostURL(`https://x.com/naporitan/Status/${ID}`)).toBeUndefined();
  });

  it('rejects a profile URL and other non-status paths', () => {
    expect(parseXPostURL('https://x.com/naporitan')).toBeUndefined();
    expect(parseXPostURL('https://x.com/')).toBeUndefined();
    expect(parseXPostURL(`https://x.com/naporitan/likes/${ID}`)).toBeUndefined();
    expect(parseXPostURL(`https://x.com/i/web/${ID}`)).toBeUndefined();
  });

  it('rejects a status segment without an id', () => {
    expect(parseXPostURL('https://x.com/naporitan/status')).toBeUndefined();
    expect(parseXPostURL('https://x.com/i/status/')).toBeUndefined();
  });
});
