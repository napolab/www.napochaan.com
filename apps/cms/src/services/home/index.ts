import { projectHome } from '../project/home';

import type { PayloadRunner } from '../payload-runner';
import type { CMSServices, HomeDTO } from '@napochaan/cms-api/services';

// The `home` global (single document).
export const createHomeService = (run: PayloadRunner): CMSServices['home'] => ({
  async get(): Promise<HomeDTO | undefined> {
    const global = await run((payload) => payload.findGlobal({ slug: 'home' }));

    return projectHome(global);
  },
});
