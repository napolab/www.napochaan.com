import { describe, expect, it } from 'vitest';

import { uploadFigureOf, uploadVideoOf } from './index';

const video = { url: '/m/a.mp4', filename: 'a.mp4', alt: 'alt a', mimeType: 'video/mp4' };

describe('uploadVideoOf', () => {
  it('reads the source, label and caption of a video upload', () => {
    expect(uploadVideoOf({ value: video, fields: { caption: 'cap' } })).toEqual({ src: '/m/a.mp4', label: 'alt a', caption: 'cap' });
  });

  it('falls back to the media alt as the caption, like an image', () => {
    expect(uploadVideoOf({ value: { ...video, mimeType: 'video/webm' }, fields: null })).toEqual({ src: '/m/a.mp4', label: 'alt a', caption: 'alt a' });
  });

  it('labels a video without alt by its caption', () => {
    expect(uploadVideoOf({ value: { ...video, alt: '' }, fields: { caption: 'cap' } })).toEqual({ src: '/m/a.mp4', label: 'cap', caption: 'cap' });
  });

  it('keeps an accessible name when both alt and caption are missing', () => {
    expect(uploadVideoOf({ value: { ...video, alt: '' } })).toEqual({ src: '/m/a.mp4', label: '動画', caption: undefined });
  });

  it.each([
    ['an image', { ...video, mimeType: 'image/png' }],
    ['a PDF', { ...video, mimeType: 'application/pdf' }],
    ['a doc without mimeType', { url: '/m/a.mp4' }],
    ['a doc without url', { mimeType: 'video/mp4' }],
    ['an unpopulated id', 7],
  ])('is undefined for %s', (_label, value) => {
    expect(uploadVideoOf({ value })).toBeUndefined();
  });

  it('never treats a video as a zoomable image figure', () => {
    expect(uploadFigureOf({ value: video })).toBeUndefined();
  });
});
