import { describe, expect, it } from 'vitest';

import { resolveDetailMetadata } from '.';

import { richTextFromParagraphs } from '@utils/sample-rich-text';

describe('resolveDetailMetadata', () => {
  it('uses meta.title as an absolute title and the display title in og/twitter', () => {
    const meta = resolveDetailMetadata({
      docTitle: 'doc title',
      path: '/works/sample',
      seo: { title: 'Admin Title' },
      genericDescription: 'お知らせ',
      defaultImage: '/og-default.png',
    });

    expect(meta.title).toEqual({ absolute: 'Admin Title' });
    expect(meta.openGraph?.title).toBe('Admin Title');
    expect(meta.twitter?.title).toBe('Admin Title');
  });

  it('falls back to docTitle as a template-able title with display title appending the suffix', () => {
    const meta = resolveDetailMetadata({
      docTitle: 'doc title',
      path: '/works/sample',
      genericDescription: 'お知らせ',
      defaultImage: '/og-default.png',
    });

    expect(meta.title).toBe('doc title');
    expect(meta.openGraph?.title).toBe('doc title — napochaan');
    expect(meta.twitter?.title).toBe('doc title — napochaan');
  });

  it('prefers meta.description over every other candidate', () => {
    const meta = resolveDetailMetadata({
      docTitle: 'doc',
      path: '/works/sample',
      seo: { description: 'admin description' },
      descriptionCandidates: ['field description'],
      body: richTextFromParagraphs(['body text']),
      genericDescription: 'お知らせ',
      defaultImage: '/og-default.png',
    });

    expect(meta.description).toBe('admin description');
  });

  it('falls back to a non-empty field candidate when meta.description is absent', () => {
    const meta = resolveDetailMetadata({
      docTitle: 'doc',
      path: '/works/sample',
      descriptionCandidates: [undefined, '', 'field description'],
      body: richTextFromParagraphs(['body text']),
      genericDescription: 'お知らせ',
      defaultImage: '/og-default.png',
    });

    expect(meta.description).toBe('field description');
  });

  it('derives the description from the body when meta and field candidates are empty', () => {
    const meta = resolveDetailMetadata({
      docTitle: 'doc',
      path: '/works/sample',
      body: richTextFromParagraphs(['  derived   body  text  ']),
      genericDescription: 'お知らせ',
      defaultImage: '/og-default.png',
    });

    expect(meta.description).toBe('derived body text');
  });

  it('collapses whitespace and truncates a long body excerpt to a boundary with an ellipsis', () => {
    const long = `${'word '.repeat(60)}`.trim();
    const meta = resolveDetailMetadata({
      docTitle: 'doc',
      path: '/works/sample',
      body: richTextFromParagraphs([long]),
      genericDescription: 'お知らせ',
      defaultImage: '/og-default.png',
    });

    const description = meta.description ?? '';
    expect(description.endsWith('…')).toBe(true);
    expect(description.length).toBeLessThanOrEqual(122);
    expect(description.includes('  ')).toBe(false);
  });

  const excerptOf = (paragraphs: string[]): string | undefined =>
    resolveDetailMetadata({ docTitle: 'doc', path: '/news/x', body: richTextFromParagraphs(paragraphs), genericDescription: 'お知らせ', defaultImage: '/og-default.png' }).description;

  it('ends a Japanese body excerpt on a sentence boundary instead of mid-sentence', () => {
    const first = `${'あ'.repeat(50)}。`;
    const second = `${'い'.repeat(50)}。`;
    const third = `${'う'.repeat(50)}。`;

    expect(excerptOf([`${first}${second}${third}`])).toBe(`${first} ${second}`);
  });

  it('treats ！ ？ and ASCII sentence ends as boundaries and keeps v1.2 intact', () => {
    const a = `${'a'.repeat(60)}!`;
    const b = `v1.2 ${'b'.repeat(70)}.`;

    expect(excerptOf([`${a} ${b}`])).toBe(a);
    expect(excerptOf(['See v1.2 now.'])).toBe('See v1.2 now.');
  });

  it('cuts at a line break between blocks', () => {
    const line1 = 'あ'.repeat(70);
    const line2 = 'い'.repeat(70);

    expect(excerptOf([line1, line2])).toBe(line1);
  });

  it('soft-cuts a single over-long sentence at 、 with an ellipsis', () => {
    const long = `${'あ'.repeat(80)}、${'い'.repeat(80)}。`;

    expect(excerptOf([long])).toBe(`${'あ'.repeat(80)}…`);
  });

  it('falls back to the generic description when nothing else is available', () => {
    const meta = resolveDetailMetadata({
      docTitle: 'doc',
      path: '/works/sample',
      genericDescription: 'お知らせ',
      defaultImage: '/og-default.png',
    });

    expect(meta.description).toBe('お知らせ');
  });

  it('emits the shared site-wide og fields, og:url from path, and the large twitter card', () => {
    const meta = resolveDetailMetadata({
      docTitle: 'doc',
      path: '/works/w1',
      genericDescription: 'works',
      defaultImage: '/og-default.png',
    });

    const openGraph = meta.openGraph;
    const type = openGraph !== null && openGraph !== undefined && 'type' in openGraph ? openGraph.type : undefined;
    expect(type).toBe('website');
    expect(openGraph?.siteName).toBe('napochaan');
    expect(openGraph?.locale).toBe('ja_JP');
    expect(openGraph?.url).toBe('/works/w1');

    const twitter = meta.twitter;
    const card = twitter !== null && twitter !== undefined && 'card' in twitter ? twitter.card : undefined;
    expect(card).toBe('summary_large_image');

    expect(meta.alternates?.canonical).toBe('/works/w1');
  });

  it('does not emit explicit og/twitter images (file-convention owns them)', () => {
    const meta = resolveDetailMetadata({
      docTitle: 'Example',
      path: '/works/1',
      genericDescription: 'works',
      defaultImage: '/og-default.png',
    });
    expect(meta.openGraph !== null && meta.openGraph !== undefined && 'images' in meta.openGraph ? meta.openGraph.images : undefined).toBeUndefined();
    expect(meta.twitter !== null && meta.twitter !== undefined && 'images' in meta.twitter ? meta.twitter.images : undefined).toBeUndefined();
  });

  it('adds a text/markdown alternate when markdown is given', () => {
    const result = resolveDetailMetadata({ docTitle: 't', path: '/blog/x', genericDescription: 'g', defaultImage: '/og.png', markdown: '/blog/x.md' });
    expect(result.alternates).toMatchObject({ canonical: '/blog/x', types: { 'text/markdown': [{ url: '/blog/x.md', title: 't' }] } });
  });

  it('emits canonical-only alternates when markdown is absent', () => {
    const result = resolveDetailMetadata({ docTitle: 't', path: '/blog/x', genericDescription: 'g', defaultImage: '/og.png' });
    expect(result.alternates).toEqual({ canonical: '/blog/x' });
  });
});
