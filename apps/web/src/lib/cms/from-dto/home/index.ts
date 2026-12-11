import { homeCopyDefaults } from '../../../../features/home/home-copy-defaults';

import type { HomeCopy } from '../../../../features/home/home-copy-defaults';
import type { HomeDTO } from '@napochaan/cms-api/services';

// An empty string means "unset" for the required copy, so the built-in default applies.
const orDefault = (value: string, fallback: string): string => (value === '' ? fallback : value);

// Maps the cms `HomeDTO` to the site's `HomeCopy`, falling back per field to the built-in
// copy. `statement` is the exception: empty is a deliberate "show nothing", so it is
// kept as-is. Pure.
export const fromHomeDTO = (dto: HomeDTO): HomeCopy => ({
  kicker: orDefault(dto.kicker, homeCopyDefaults.kicker),
  name: orDefault(dto.name, homeCopyDefaults.name),
  lead: orDefault(dto.lead, homeCopyDefaults.lead),
  sub: orDefault(dto.sub, homeCopyDefaults.sub),
  skills: dto.skills.length === 0 ? homeCopyDefaults.skills : dto.skills,
  now: orDefault(dto.now, homeCopyDefaults.now),
  likes: orDefault(dto.likes, homeCopyDefaults.likes),
  wants: orDefault(dto.wants, homeCopyDefaults.wants),
  statement: dto.statement,
});
