import { describe, expect, it } from 'vitest';

import { relatedWorks } from './index';

import type { WorkRow } from '../../work-row';

const works: readonly WorkRow[] = [
  { id: '1', slug: 'work-a', no: '01', title: 'a', type: 'flyer', year: 2024 },
  { id: '2', slug: 'work-b', no: '02', title: 'b', type: 'graphic', year: 2026 },
  { id: '3', slug: 'work-c', no: '03', title: 'c', type: 'vj', year: 2025 },
  { id: '4', slug: 'work-d', no: '04', title: 'd', type: 'graphic', year: 2023 },
  { id: '5', slug: 'work-e', no: '05', title: 'e', type: 'graphic', year: 2022 },
  { id: '6', slug: 'work-f', no: '06', title: 'f', type: 'graphic', year: 2021 },
];

describe('relatedWorks', () => {
  it('returns works of the same type, excluding the work itself', () => {
    const [target] = works.filter((work) => work.id === '2');
    const related = relatedWorks(works, target!);

    expect(related.map((work) => work.id)).toEqual(['4', '5', '6']);
  });

  it('caps the result at the limit (default 3)', () => {
    const [target] = works.filter((work) => work.id === '2');

    expect(relatedWorks(works, target!)).toHaveLength(3);
  });

  it('honours a custom limit', () => {
    const [target] = works.filter((work) => work.id === '2');

    expect(relatedWorks(works, target!, 2).map((work) => work.id)).toEqual(['4', '5']);
  });

  it('fills the remaining slots with the most recent other works', () => {
    const [target] = works.filter((work) => work.id === '1');

    expect(relatedWorks(works, target!).map((work) => work.id)).toEqual(['2', '3', '4']);
  });

  it('keeps same-type works first, then tops up with recent others', () => {
    const rows: readonly WorkRow[] = [
      { id: '1', slug: 'a', no: '01', title: 'a', type: 'vj', year: 2020 },
      { id: '2', slug: 'b', no: '02', title: 'b', type: 'vj', year: 2019 },
      { id: '3', slug: 'c', no: '03', title: 'c', type: 'dev', year: 2021 },
      { id: '4', slug: 'd', no: '04', title: 'd', type: 'dev', year: 2025, date: '2025-01-01' },
      { id: '5', slug: 'e', no: '05', title: 'e', type: 'dev', year: 2025, date: '2025-06-01' },
    ];

    expect(relatedWorks(rows, rows[0]!).map((work) => work.id)).toEqual(['2', '5', '4']);
  });

  it('returns fewer than the limit only when the archive is that small', () => {
    const [only, other] = works;

    expect(relatedWorks([only!, other!], only!)).toEqual([other]);
    expect(relatedWorks([only!], only!)).toEqual([]);
  });

  it('never includes the work itself', () => {
    const [target] = works.filter((work) => work.id === '4');
    const related = relatedWorks(works, target!);

    expect(related.some((work) => work.id === '4')).toBe(false);
  });

  describe('keyword relevance', () => {
    const row = (id: string, slug: string, title: string, description: string, type = 'production', year = 2026): WorkRow => ({ id, slug, no: id, title, type, year, description });
    const catalog: readonly WorkRow[] = [
      row('1', 'ahub-seek-vj', 'エイハブ AHUB 2nd ONEMAN LIVE「Seek」VJ', 'エイハブ AHUB さんの ONEMAN LIVE で VJ を担当した。'),
      row('2', 'bot-2ch', 'bot-2ch の制作', 'AI エージェントが書き込む掲示板。'),
      row('3', 'surface-mapper', 'OBS Studio プラグイン「Surface Mapper」の制作', 'OBS の映像を貼り付ける。VRChat やリアルの現場で使う。'),
      row('4', 'ahub-inherit-website', 'エイハブ AHUB 特設サイト制作', 'エイハブ AHUB さんの特設サイトを制作した。'),
      row('5', 'ahub-umanity-hp', 'AHUB UMANITY 特設 HP 制作', 'エイハブ さんの HP を制作した。', 'production', 2020),
      row('6', 'vrc-world', 'VRC ワールドの VJ', 'VRC で VJ をした。', 'vj', 2019),
      row('7', 'vrchat-event', 'VRChat イベント配信', 'VRChat のイベントで配信した。', 'support', 2018),
      row('8', 'alpha', 'サイト制作 A', 'website を制作した。', 'web'),
      row('9', 'beta', 'サイト制作 B', 'website を制作した。', 'web2'),
    ];
    const byID = (id: string): WorkRow => catalog.find((work) => work.id === id) ?? catalog[0]!;
    const slugs = (id: string): string[] => relatedWorks(catalog, byID(id)).map((work) => work.slug);

    it('ranks works that share a client name first', () => {
      expect(slugs('4').slice(0, 2).sort()).toEqual(['ahub-seek-vj', 'ahub-umanity-hp']);
    });

    it('treats vrc and VRChat as the same topic', () => {
      expect(slugs('6')).toContain('vrchat-event');
      expect(slugs('3')).toEqual(expect.arrayContaining(['vrc-world', 'vrchat-event']));
    });

    it('does not relate works through generic words only', () => {
      expect(slugs('8')).not.toContain('beta');
      expect(slugs('8')).toEqual(['ahub-seek-vj', 'bot-2ch', 'surface-mapper']);
    });

    it('works with title and slug only when description is missing', () => {
      const bare: readonly WorkRow[] = [
        { id: 'a', slug: 'ahub-one', no: '1', title: 'AHUB one', type: 'x', year: 2020 },
        { id: 'b', slug: 'other', no: '2', title: 'other', type: 'x', year: 2024 },
        { id: 'c', slug: 'ahub-two', no: '3', title: 'AHUB two', type: 'y', year: 2019 },
      ];

      expect(relatedWorks(bare, bare[0]!).map((work) => work.id)).toEqual(['c', 'b']);
    });

    it('is deterministic and excludes itself', () => {
      expect(slugs('4')).toEqual(slugs('4'));
      expect(slugs('4')).not.toContain('ahub-inherit-website');
    });
  });
});
