import { describe, expect, it, vi } from 'vitest';

import { HOME_DEFAULTS } from '../../../../globals/home-defaults';

import { createHomeToolHandlers } from '.';

import type { HomeToolDeps } from '.';
import type { User } from '@payload-types';

const user = { id: 1, email: 'dev@napochaan.com' } as User;

const createDeps = () => {
  const payload = { findGlobal: vi.fn(), updateGlobal: vi.fn() };
  const deps = { payload, user } as unknown as HomeToolDeps;

  return { payload, deps };
};

const doc = (extra: Record<string, unknown> = {}) => ({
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
  _status: 'published',
  ...extra,
});

const parse = (result: { content: { text: string }[] }) => JSON.parse(result.content[0]?.text ?? '');

describe('getHome', () => {
  it('最新 draft を access を効かせて引き、skills を string[] で返す', async () => {
    const { payload, deps } = createDeps();
    payload.findGlobal.mockResolvedValue(doc());

    const result = await createHomeToolHandlers(deps).getHome();

    expect(payload.findGlobal).toHaveBeenCalledWith(expect.objectContaining({ slug: 'home', draft: true, overrideAccess: false, user }));
    expect(parse(result)).toMatchObject({ kicker: 'k', skills: ['TypeScript', 'Hono'], statement: 'st', status: 'published' });
  });

  it('最新が draft なら status: draft と未公開の note を返す', async () => {
    const { payload, deps } = createDeps();
    payload.findGlobal.mockResolvedValue(doc({ _status: 'draft' }));

    const parsed = parse(await createHomeToolHandlers(deps).getHome());

    expect(parsed.status).toBe('draft');
    expect(parsed.note).toContain('未公開');
  });

  it('未設定(null)の項目は built-in default を実効値として返す', async () => {
    const { payload, deps } = createDeps();
    payload.findGlobal.mockResolvedValue({ skills: null, lead: null, _status: 'draft' });

    const parsed = parse(await createHomeToolHandlers(deps).getHome());

    expect(parsed.lead).toBe(HOME_DEFAULTS.lead);
    expect(parsed.skills).toEqual([...HOME_DEFAULTS.skills]);
  });

  it('空文字は意図的な空としてそのまま返す', async () => {
    const { payload, deps } = createDeps();
    payload.findGlobal.mockResolvedValue(doc({ statement: '' }));

    expect(parse(await createHomeToolHandlers(deps).getHome()).statement).toBe('');
  });
});

describe('updateHome', () => {
  it('指定フィールドだけ変え、未指定は現在値を保って published で保存する', async () => {
    const { payload, deps } = createDeps();
    payload.findGlobal.mockResolvedValue(doc({ _status: 'draft' }));
    payload.updateGlobal.mockResolvedValue(doc({ lead: 'new lead' }));

    const result = await createHomeToolHandlers(deps).updateHome({ lead: 'new lead', skills: ['Astro'] });

    expect(result.isError).toBeUndefined();
    expect(payload.updateGlobal).toHaveBeenCalledWith({
      slug: 'home',
      data: {
        kicker: 'k',
        name: 'n',
        lead: 'new lead',
        sub: 's',
        skills: [{ value: 'Astro' }],
        now: 'now',
        likes: 'likes',
        wants: 'wants',
        statement: 'st',
        _status: 'published',
      },
      overrideAccess: false,
      user,
    });
    expect(parse(result).note).toContain('purge');
  });

  it('空文字(statement を消す)も有効な更新として送る', async () => {
    const { payload, deps } = createDeps();
    payload.findGlobal.mockResolvedValue(doc());
    payload.updateGlobal.mockResolvedValue(doc({ statement: '' }));

    await createHomeToolHandlers(deps).updateHome({ statement: '' });

    expect(payload.updateGlobal).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ statement: '' }) }));
  });

  it('フィールド未指定は回復ヒント付きで reject し、何も読み書きしない', async () => {
    const { payload, deps } = createDeps();

    const result = await createHomeToolHandlers(deps).updateHome({});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('kicker / name / lead / sub / skills / now / likes / wants / statement');
    expect(payload.findGlobal).not.toHaveBeenCalled();
    expect(payload.updateGlobal).not.toHaveBeenCalled();
  });

  it('payload の失敗は内部エラー文言に畳む', async () => {
    const { payload, deps } = createDeps();
    payload.findGlobal.mockResolvedValue(doc());
    payload.updateGlobal.mockRejectedValue(new Error('db down'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const result = await createHomeToolHandlers(deps).updateHome({ now: 'x' });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain('内部エラー');
  });
});
