import { HOME_DEFAULTS } from '../../../globals/home-defaults';

import type { HomeDTO } from '@napochaan/cms-api/services';
import type { Home as HomeGlobal } from '@payload-types';

// Maps the Payload `home` global to `HomeDTO`: `{ value }` rows flatten to a string array.
// A field never saved (null/undefined) takes the built-in default, so `statement` renders
// before any admin save; an explicit '' is kept (it is how an editor hides the statement).
// Pure.
export const projectHome = (global: HomeGlobal): HomeDTO => ({
  kicker: global.kicker ?? HOME_DEFAULTS.kicker,
  name: global.name ?? HOME_DEFAULTS.name,
  lead: global.lead ?? HOME_DEFAULTS.lead,
  sub: global.sub ?? HOME_DEFAULTS.sub,
  skills: global.skills ? global.skills.map((row) => row.value) : [...HOME_DEFAULTS.skills],
  now: global.now ?? HOME_DEFAULTS.now,
  likes: global.likes ?? HOME_DEFAULTS.likes,
  wants: global.wants ?? HOME_DEFAULTS.wants,
  statement: global.statement ?? HOME_DEFAULTS.statement,
});
