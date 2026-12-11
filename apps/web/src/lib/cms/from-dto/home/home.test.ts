import { describe, expect, it } from 'vitest';

import { homeCopyDefaults } from '../../../../features/home/home-copy-defaults';

import { fromHomeDTO } from './index';

import type { HomeDTO } from '@napochaan/cms-api/services';

const dto: HomeDTO = { kicker: 'k', name: 'n', lead: 'l', sub: 's', skills: ['Hono'], now: 'now', likes: 'likes', wants: 'wants', statement: 'st' };

describe('fromHomeDTO', () => {
  it('carries every field through', () => {
    expect(fromHomeDTO(dto)).toEqual(dto);
  });

  it('falls back per field to the built-in copy when a field is empty', () => {
    const copy = fromHomeDTO({ ...dto, lead: '', skills: [], now: '' });

    expect(copy.lead).toBe(homeCopyDefaults.lead);
    expect(copy.skills).toEqual(homeCopyDefaults.skills);
    expect(copy.now).toBe(homeCopyDefaults.now);
    expect(copy.kicker).toBe('k');
  });

  it('keeps an empty statement (deliberately hidden)', () => {
    expect(fromHomeDTO({ ...dto, statement: '' }).statement).toBe('');
  });
});
