import { describe, expect, it } from 'vitest';

import { parseXSyndicationPost } from '@utils/x-embed/syndication';

import post1585341984679469056 from './fixtures/1585341984679469056.json';
import post20 from './fixtures/20.json';
import post2121076974047371649 from './fixtures/2121076974047371649.json';
import post2126576652855759031 from './fixtures/2126576652855759031.json';
import post2126591228733177925 from './fixtures/2126591228733177925.json';
import post440322224407314432 from './fixtures/440322224407314432.json';
import post896523232098078720 from './fixtures/896523232098078720.json';
import measured from './fixtures/measured.json';
import { countTextLines, estimateTextLinesAt, estimateXEmbedReserve, visibleTextOf, xEmbedBucketOf, xEmbedReserveAt } from './index';

import type { XSyndicationPost } from '@utils/x-embed/syndication';

// Syndication responses trimmed to the fields the estimator reads; measured.json holds
// the rendered heights (px, incl. the widget's 10px + 10px margins) of each post at
// each box width.
const parse = (value: unknown): XSyndicationPost => parseXSyndicationPost(value)._unsafeUnwrap();

const POSTS: Record<string, XSyndicationPost> = {
  '20': parse(post20),
  '2121076974047371649': parse(post2121076974047371649),
  '440322224407314432': parse(post440322224407314432),
  '2126591228733177925': parse(post2126591228733177925),
  '896523232098078720': parse(post896523232098078720),
  '2126576652855759031': parse(post2126576652855759031),
  '1585341984679469056': parse(post1585341984679469056),
};

const postOf = (id: string): XSyndicationPost => {
  const post = POSTS[id];
  if (post === undefined) throw new Error(`no fixture for ${id}`);
  return post;
};

const reserveOf = (id: string) => {
  const reserve = estimateXEmbedReserve(postOf(id));
  if (reserve === undefined) throw new Error(`no reserve for ${id}`);
  return reserve;
};

const pairs = Object.entries(measured.heights).flatMap(([id, heights]) => measured.widths.map((width, index) => ({ id, width, measured: heights[index] ?? Number.NaN })));

describe('visibleTextOf', () => {
  it('drops the media link even inside the display range', () => {
    expect(visibleTextOf(postOf('440322224407314432'))).toBe("If only Bradley's arm was longer. Best photo ever. #oscars");
  });

  it('reads display_text_range in UTF-16 units and shows t.co links as their display URL', () => {
    const text = visibleTextOf(postOf('2121076974047371649'));
    expect(text.endsWith('#GOLDDISC')).toBe(true);
    expect(text).toContain('zerotokyo.zaiko.io/e/gold-disc-11…');
    expect(text).not.toContain('t.co');
  });

  // Pins the UTF-16 reading: in code points, [0, 8] of this text would also take the comma.
  it('ends the display range at a UTF-16 offset past an astral emoji', () => {
    expect(visibleTextOf({ text: '😀 hello, world', display_text_range: [0, 8] })).toBe('😀 hello');
  });

  it('decodes the HTML entities the API escapes', () => {
    expect(visibleTextOf({ text: 'a &amp; b &lt;3', display_text_range: [0, 15] })).toBe('a & b <3');
  });
});

describe('countTextLines', () => {
  it('is 0 for no text and counts blank paragraphs as lines', () => {
    expect(countTextLines('', { fontSizePX: 20, textWidthPX: 500 })).toBe(0);
    expect(countTextLines('a\n\nb', { fontSizePX: 20, textWidthPX: 500 })).toBe(3);
  });

  it('wraps CJK per character and Latin per word', () => {
    expect(countTextLines('あ'.repeat(30), { fontSizePX: 20, textWidthPX: 200 })).toBe(3);
    expect(countTextLines('word '.repeat(20).trim(), { fontSizePX: 20, textWidthPX: 200 })).toBeGreaterThan(1);
  });

  it('breaks a word longer than the line across lines', () => {
    expect(countTextLines('a'.repeat(100), { fontSizePX: 20, textWidthPX: 230 })).toBe(5);
  });
});

// Lines of the post's own text at each measured width, derived from measured.json
// (height minus the media share is a whole number of line steps).
// Widths: 250 265 280 290 | 300 330 345 | 360 400 450 500 550.
const MEASURED_LINES: Record<string, readonly number[]> = {
  '20': [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  '1585341984679469056': [2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  '2126576652855759031': [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  '440322224407314432': [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1],
  '896523232098078720': [4, 4, 4, 3, 3, 3, 3, 4, 3, 3, 3, 2],
  '2121076974047371649': [24, 23, 22, 22, 22, 22, 22, 22, 22, 22, 22, 22],
  '2126591228733177925': [4, 4, 3, 3, 3, 2, 2, 3, 3, 2, 2, 2],
};

describe('estimateTextLinesAt (calibration)', () => {
  it('matches the measured line counts at most widths', () => {
    const misses = pairs.filter(({ id, width }, index) => {
      const expected = MEASURED_LINES[id]?.[index % measured.widths.length];
      return estimateTextLinesAt(postOf(id), width) !== expected;
    });
    // Glyph widths are per character class, not per glyph, so the model misses by one
    // line where a paragraph sits within a few px of the column edge. Every miss is at a
    // width other than its bucket's representative (phone 270 / narrow 320 / mid 430 /
    // wide 550), where the reserve's line count is taken; the height test bounds the cost.
    expect(misses.map(({ id, width }) => `${id}@${width}`)).toEqual([
      '2121076974047371649@250',
      '2121076974047371649@265',
      '2121076974047371649@360',
      '2126591228733177925@250',
      '2126591228733177925@265',
      '896523232098078720@280',
      '2126576652855759031@250',
      '1585341984679469056@280',
      '1585341984679469056@360',
    ]);
  });
});

describe('estimateXEmbedReserve (calibration)', () => {
  const rows = pairs.map((pair) => {
    const predicted = Math.round(xEmbedReserveAt(reserveOf(pair.id), pair.width));
    return { ...pair, predicted, diff: predicted - pair.measured };
  });

  it('predicts every measured (post, width) height within 30px, 5px on average', () => {
    for (const row of rows) {
      expect(Math.abs(row.diff), `${row.id} @ ${row.width}px: measured ${row.measured}, predicted ${row.predicted}`).toBeLessThanOrEqual(30);
    }
    const mean = rows.reduce((sum, row) => sum + Math.abs(row.diff), 0) / rows.length;
    expect(mean, `mean abs error ${mean.toFixed(2)}px over ${rows.length} pairs`).toBeLessThanOrEqual(5);
  });

  it('reads the media ratio, clamped to square', () => {
    expect(reserveOf('20').mediaRatio).toBe(0);
    expect(reserveOf('440322224407314432').mediaRatio).toBe(0.5625);
    expect(reserveOf('2126576652855759031').mediaRatio).toBe(1);
    // The quoted post's video.
    expect(reserveOf('2126591228733177925').mediaRatio).toBe(1);
  });
});

describe('estimateXEmbedReserve (uncalibrated shapes)', () => {
  const base = postOf('440322224407314432');
  const photo = base.mediaDetails?.[0];
  if (photo === undefined) throw new Error('fixture must carry a photo');

  it.each([
    ['multiple media', { ...base, mediaDetails: [photo, photo] }],
    ['a link card / poll', { ...base, card: { name: 'summary_large_image' } }],
    ['a reply', { ...base, in_reply_to_status_id_str: '1' }],
    ['an edited post', { ...base, isEdited: true }],
    ['a long post', { ...base, note_tweet: {} }],
    ['an unknown media type', { ...base, mediaDetails: [{ ...photo, type: 'audio' }] }],
    ['a quoted post with a card', { ...base, mediaDetails: [], quoted_tweet: { ...base, card: {} } }],
    ['media on both the post and the quoted post', { ...base, quoted_tweet: base }],
  ])('is undefined for %s', (_, post) => {
    expect(estimateXEmbedReserve(post)).toBeUndefined();
  });

  it('still reserves for a media-only post (no text block)', () => {
    const reserve = estimateXEmbedReserve({ ...base, display_text_range: [0, 0] });
    expect(reserve?.mediaRatio).toBe(0.5625);
  });
});

describe('xEmbedReserveAt', () => {
  const reserve = { fixed: { phone: 220, narrow: 200, mid: 250, wide: 300 }, mediaRatio: 0.5 };

  it('picks the bucket at 300px / 360px / 500px', () => {
    expect(xEmbedBucketOf(299)).toBe('phone');
    expect(xEmbedBucketOf(300)).toBe('narrow');
    expect(xEmbedBucketOf(359)).toBe('narrow');
    expect(xEmbedBucketOf(360)).toBe('mid');
    expect(xEmbedBucketOf(499)).toBe('mid');
    expect(xEmbedBucketOf(500)).toBe('wide');
  });

  it('adds the media share of the widget width, capped at 550px', () => {
    expect(xEmbedReserveAt(reserve, 280)).toBe(220 + (280 - 51) * 0.5);
    expect(xEmbedReserveAt(reserve, 300)).toBe(200 + (300 - 51) * 0.5);
    expect(xEmbedReserveAt(reserve, 400)).toBe(250 + (400 - 51) * 0.5);
    expect(xEmbedReserveAt(reserve, 900)).toBe(300 + (550 - 51) * 0.5);
  });
});
