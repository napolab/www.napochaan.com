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
});
