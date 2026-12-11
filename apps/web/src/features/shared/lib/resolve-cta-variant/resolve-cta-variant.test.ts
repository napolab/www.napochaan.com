import { describe, expect, it } from 'vitest';

import { resolveCtaVariant } from './index';

describe('resolveCtaVariant', () => {
  it.each([
    [{ slug: 'my-dj-set-notes' }],
    [{ slug: 'x', title: 'VJ 用に OBS を組む' }],
    [{ slug: 'x', title: 'VRChat のクラブで回した話' }],
    [{ slug: 'x', tags: ['MIDI'] }],
    [{ slug: 'x', title: 'ライブ演出のメモ' }],
  ])('uses booking for performance posts %o', (subject) => {
    expect(resolveCtaVariant(subject)).toBe('booking');
  });

  it.each([
    [{ slug: 'astro-on-workers', title: 'Astro を Workers で動かす' }],
    [{ slug: 'observer-pattern', title: 'Observer の話' }],
    [{ slug: 'admin-panel', title: '管理画面のデザイン' }],
    [{ slug: 'x' }],
  ])('uses work for everything else %o', (subject) => {
    expect(resolveCtaVariant(subject)).toBe('work');
  });
});
