import { Hono } from 'hono';

import { notFound } from '../../responses';

import type { CMSServices } from '../../../services/index';

export const homeRoute = (services: CMSServices) =>
  new Hono().get('/', async (c) => {
    const home = await services.home.get();
    if (!home) return notFound(c);
    return c.json(home, 200);
  });
