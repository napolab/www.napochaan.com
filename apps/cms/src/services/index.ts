import { withPayload } from '../rpc/local-payload';
import { createBlogService } from './blog';
import { createGalleryService } from './gallery';
import { createHomeService } from './home';
import { createLogsService } from './logs';
import { createMediaService } from './media';
import { createNewsService } from './news';
import { createPreviewService } from './preview';
import { createProfileService } from './profile';
import { createWorksService } from './works';

import type { PayloadRunner } from './payload-runner';
import type { CMSServices } from '@napochaan/cms-api/services';

// Composition root: binds every service to a Payload runner scoped to this
// request's Cloudflare env/ctx.
export const createPayloadServices = (env: CloudflareEnv, ctx: ExecutionContext): CMSServices => {
  const run: PayloadRunner = async (fn) => withPayload(env, ctx, fn);

  return {
    blog: createBlogService(run),
    news: createNewsService(run),
    works: createWorksService(run),
    gallery: createGalleryService(run),
    logs: createLogsService(run),
    profile: createProfileService(run),
    home: createHomeService(run),
    media: createMediaService(env.R2),
    preview: createPreviewService(env.PREVIEW_SECRET),
  };
};
