import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createFakeCMSBinding, createFakeCMSServices, fakeHome } from '../../../__mocks__/cms-services';

import { findHome } from './index';

import type { CMSServices } from '@napochaan/cms-api/services';

const context = vi.hoisted(() => ({ env: {} as { CMS?: { fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> } } }));

// The adapters read the CMS binding from the per-request context (getCMSClient).
vi.mock('@lib/request-context', () => ({ getRequestContext: () => context }));

const useServices = (overrides: Partial<CMSServices> = {}) => {
  context.env = { CMS: createFakeCMSBinding(createFakeCMSServices(overrides)) };
};

const boom = async (): Promise<never> => {
  throw new Error('boom');
};

beforeEach(() => {
  useServices();
});

describe('home adapter', () => {
  it('returns the home', async () => {
    expect(await findHome()).toEqual(fakeHome);
  });

  it('returns undefined on a 404', async () => {
    useServices({ home: { get: async () => undefined } });
    expect(await findHome()).toBeUndefined();
  });

  it('throws on a 500', async () => {
    useServices({ home: { get: boom } });
    await expect(findHome()).rejects.toThrow(/500/);
  });
});
