import { describe, expect, it } from 'vitest';

import { buildAboutDescription, resolveAboutMetadata } from './metadata';

describe('about metadata', () => {
  it('keeps the tagline and lists activities within 80–120 chars', () => {
    const d = buildAboutDescription('おそろしき、なんでも屋。');

    expect(d.startsWith('おそろしき、なんでも屋。')).toBe(true);
    expect(d).toContain('VRChat');
    expect(d).toContain('連絡先');
    expect(d.length).toBeGreaterThanOrEqual(80);
    expect(d.length).toBeLessThanOrEqual(120);
  });

  it('falls back when tagline is missing or blank', () => {
    expect(buildAboutDescription(undefined)).toContain('napochaan のプロフィール');
    expect(buildAboutDescription('  ')).toContain('VJ');
  });

  it('emits breadcrumb', () => {
    expect(resolveAboutMetadata(undefined).breadcrumb).toEqual([
      { name: 'home', path: '/' },
      { name: 'about', path: '/about' },
    ]);
  });

  it('emits ProfilePage structured data', () => {
    expect(resolveAboutMetadata(undefined).structuredData).toMatchObject({ type: 'profilePage' });
  });
});
