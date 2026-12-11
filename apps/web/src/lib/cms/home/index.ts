import { getCMSClient } from '@lib/cms/client';
import { fromHomeDTO } from '../from-dto/home';
import { assertOK } from '../response-error';

import type { HomeCopy } from '../../../features/home/home-copy-defaults';

// The `home` global (top page copy). 404 (not yet authored) → undefined; other non-2xx throw.
export const findHome = async (): Promise<HomeCopy | undefined> => {
  const cms = getCMSClient();
  const res = await cms.home.$get();
  if (res.status === 404) return undefined;
  assertOK('GET /home', res);

  return fromHomeDTO(await res.json());
};
