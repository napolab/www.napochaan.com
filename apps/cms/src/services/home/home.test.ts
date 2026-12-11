import { describe, expect, it } from 'vitest';

import { createFakeRunner } from '../payload-runner/fake';

import { createHomeService } from './index';

describe('createHomeService', () => {
  it('get() reads the home global and projects it', async () => {
    const { run, findGlobal } = createFakeRunner({ global: { lead: 'l', skills: [{ id: 'a', value: 'Hono' }] } });

    const home = await createHomeService(run).get();

    expect(findGlobal).toHaveBeenCalledWith({ slug: 'home' });
    expect(home?.lead).toBe('l');
    expect(home?.skills).toEqual(['Hono']);
  });
});
