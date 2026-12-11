import { describe, expect, it } from 'vitest';

import { relatedPosts } from './index';

import type { Post } from '../../../blog/post';
import type { WorkRow } from '../../work-row';
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical';

const work: WorkRow = { id: 'w', slug: 'surface-mapper', no: '01', title: 'Surface Mapper', type: 'dev', year: 2026 };

const bodyLinking = (url: string): SerializedEditorState =>
  JSON.parse(JSON.stringify({ root: { type: 'root', children: [{ type: 'paragraph', children: [{ type: 'link', fields: { url }, children: [{ type: 'text', text: 'x' }] }] }] } }));

const post = (id: string, overrides: Partial<Post> = {}): Post => ({ id, slug: id, index: '01', title: `post ${id}`, readMin: 1, date: '2026-01-01', excerpt: 'none', ...overrides });

describe('relatedPosts', () => {
  it('finds posts whose body links to /works/<slug>', () => {
    const posts = [post('a', { body: bodyLinking('/works/surface-mapper') }), post('b', { body: bodyLinking('/works/other') }), post('c')];
    expect(relatedPosts(posts, work).map((p) => p.id)).toEqual(['a']);
  });

  it('matches absolute links but not a longer slug sharing the prefix', () => {
    const posts = [post('a', { body: bodyLinking('https://napochaan.com/works/surface-mapper?x=1') }), post('b', { body: bodyLinking('/works/surface-mapper-2') })];
    expect(relatedPosts(posts, work).map((p) => p.id)).toEqual(['a']);
  });

  it('adds title / excerpt mentions after the linking posts, ignoring very short titles', () => {
    const posts = [post('m', { title: 'Surface Mapper 制作記', date: '2026-03-01' }), post('l', { body: bodyLinking('/works/surface-mapper'), date: '2026-01-01' })];
    expect(relatedPosts(posts, work).map((p) => p.id)).toEqual(['l', 'm']);
    expect(relatedPosts([post('x', { excerpt: 'ab ab' })], { ...work, title: 'ab' })).toEqual([]);
  });

  it('caps at the limit (3), newest first', () => {
    const posts = ['1', '2', '3', '4'].map((n) => post(n, { body: bodyLinking('/works/surface-mapper'), date: `2026-0${n}-01` }));
    expect(relatedPosts(posts, work).map((p) => p.id)).toEqual(['4', '3', '2']);
  });
});
