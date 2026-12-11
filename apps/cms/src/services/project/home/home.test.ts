import { describe, expect, it } from 'vitest';

import { HOME_DEFAULTS } from '../../../globals/home-defaults';

import { projectHome } from './index';

import type { Home as HomeGlobal } from '@payload-types';

describe('projectHome', () => {
  it('flattens skills rows and carries every text field', () => {
    const home = projectHome({
      kicker: 'k',
      name: 'n',
      lead: 'l',
      sub: 's',
      skills: [
        { id: 'a', value: 'TypeScript' },
        { id: 'b', value: 'Hono' },
      ],
      now: 'now',
      likes: 'likes',
      wants: 'wants',
      statement: 'st',
    } as unknown as HomeGlobal);

    expect(home).toEqual({ kicker: 'k', name: 'n', lead: 'l', sub: 's', skills: ['TypeScript', 'Hono'], now: 'now', likes: 'likes', wants: 'wants', statement: 'st' });
  });

  it('fills never-saved fields with the built-in defaults', () => {
    const home = projectHome({ skills: null } as unknown as HomeGlobal);

    expect(home).toEqual({ ...HOME_DEFAULTS, skills: [...HOME_DEFAULTS.skills] });
  });

  it('keeps an explicit empty string (how an editor hides the statement)', () => {
    expect(projectHome({ statement: '' } as unknown as HomeGlobal).statement).toBe('');
  });
});
