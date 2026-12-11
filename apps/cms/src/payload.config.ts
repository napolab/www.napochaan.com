import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { getCloudflareContext } from '@opennextjs/cloudflare';
import { cloudflareAccessPlugin } from '@napolab/payload-cloudflare-access/plugin';
import { sqliteD1Adapter } from '@payloadcms/db-d1-sqlite';
import { seoPlugin } from '@payloadcms/plugin-seo';
import { lexicalEditor } from '@payloadcms/richtext-lexical';
import { r2Storage } from '@payloadcms/storage-r2';
import { ja } from '@payloadcms/translations/languages/ja';
import { buildConfig } from 'payload';

import { blogEditorFeatures } from './lib/payload/editor-features';
import { Blog } from './collections/blog';
import { Gallery } from './collections/gallery';
import { Logs } from './collections/logs';
import { Media } from './collections/media';
import { News } from './collections/news';
import { Users } from './collections/users';
import { Works } from './collections/works';
import { Home } from './globals/home';
import { Profile } from './globals/profile';
import { createPreviewURLFactory, draftPreviewRoute } from './lib/payload/create-preview-url-factory';
import { resolveAllowedOrigins } from './lib/payload/resolve-allowed-origins';

import type { CloudflareContext } from '@opennextjs/cloudflare';

const filename = fileURLToPath(import.meta.url);
const dirname = path.dirname(filename);

// ---------------------------------------------------------------------------
// Cloudflare bindings resolution
// ---------------------------------------------------------------------------
// This config is evaluated in three contexts, each resolving its bindings
// (D1, R2, ...) from a different source:
//
//   1. `next build` — Next spawns parallel build workers that each evaluate this
//      module. Booting miniflare (via `getCloudflareContext`) in every worker
//      deadlocks on the shared local SQLite state (SQLITE_BUSY). The build never
//      runs DB/R2 queries (admin/api routes are dynamic; marketing pages don't
//      read Payload), so we hand Payload inert stub bindings. Detected via
//      `NEXT_PHASE`, which IS set in the build worker subprocesses.
//   2. Payload CLI bin scripts (generate / migrate / seed / reset / run) run
//      outside the worker runtime, so they resolve bindings through wrangler's
//      `getPlatformProxy`. Remote bindings are used ONLY for an explicit deploy
//      target (`CLOUDFLARE_ENV=staging|production`); otherwise local miniflare,
//      so the CLI needs no `wrangler login` or real Cloudflare resources.
//   3. `next dev` and the deployed worker — resolve through OpenNext's
//      `getCloudflareContext`, the single shared runtime context.
const deployTarget = process.env.CLOUDFLARE_ENV;
const useRemoteBindings = deployTarget === 'staging' || deployTarget === 'production';
const isPayloadCliInvocation = process.argv.find((value) => value.match(/^(generate|migrate|seed|reset|run):?/)) !== undefined;
const isNextBuild = process.env.NEXT_PHASE === 'phase-production-build';

const getCloudflareContextFromWrangler = async (): Promise<CloudflareContext> => {
  const { getPlatformProxy } = (await import(/* webpackIgnore: true */ `${'__wrangler'.replaceAll('_', '')}`)) as {
    getPlatformProxy: (options: { environment?: string; experimental?: { remoteBindings?: boolean } }) => Promise<CloudflareContext>;
  };
  return getPlatformProxy({
    environment: deployTarget,
    experimental: { remoteBindings: useRemoteBindings },
  });
};

// The build stub carries the dev `CMS_ORIGIN` only so the cors/csrf allowlist is
// well-formed during `next build`; it never serves a request.
const getBuildStubContext = (): CloudflareContext => ({ env: { D1: {} as D1Database, R2: {} as R2Bucket, CMS_ORIGIN: 'http://localhost:3001' } as Cloudflare.Env }) as CloudflareContext;

const resolveCloudflareContext = async (): Promise<CloudflareContext> => {
  if (isNextBuild) return getBuildStubContext();
  if (isPayloadCliInvocation) return getCloudflareContextFromWrangler();
  return getCloudflareContext({ async: true });
};

const cloudflare = await resolveCloudflareContext();
const cfEnv = cloudflare.env;

const d1 = cfEnv.D1;
const r2 = cfEnv.R2;
if (d1 === undefined || r2 === undefined) {
  throw new Error('Cloudflare bindings D1/R2 are not available in this context');
}

// Single source of the resolved R2 binding for bin scripts. `seed:export` reads
// media bytes directly from R2 instead of over HTTP; the Payload CLI already loads
// this config to obtain the SanitizedConfig, so re-importing it from a bin reuses
// the same resolved binding (ESM single evaluation) — no second getPlatformProxy.
export const r2Bucket = r2;

// Same idea for D1: `migrate:check-drift` probes `sqlite_master` for the
// `payload_migrations` table (a fresh DB has none) before querying it.
export const d1Database = d1;

// PAYLOAD_SECRET signs auth tokens, so it MUST be a real secret at runtime.
// Single source = the Cloudflare env: `getPlatformProxy` / `getCloudflareContext`
// reads `.dev.vars` for both `next dev` and the Payload CLI (migrate/seed), and the
// deployed worker exposes the `wrangler secret` there. The build stub has no secret,
// so the placeholder is allowed ONLY during `next build`; the generated type claims
// `PAYLOAD_SECRET: string`, but that is too optimistic for the build stub, so the
// runtime guards below stay even though they look type-unreachable.
const secret = cfEnv.PAYLOAD_SECRET ?? (isNextBuild ? 'build-time-placeholder-not-used-at-runtime' : undefined);
if (secret === undefined) {
  throw new Error('PAYLOAD_SECRET is required at runtime. Set it via `wrangler secret put PAYLOAD_SECRET`.');
}

// Public origin of apps/web (per-environment `WEB_ORIGIN` wrangler var). Live
// Preview iframes the web app's `/next/preview` handshake from the cms admin.
// It is deliberately NOT added to `cors`/`csrf`: web never calls the cms from the
// browser. `serverURL` stays unset so media URLs remain relative (`/api/media/file/*`).
const webOrigin = cfEnv.WEB_ORIGIN;
// cors/csrf allowlist = the cms's own origin (`CMS_ORIGIN` wrangler var).
const allowedOrigins = resolveAllowedOrigins(cfEnv);
const previewSecret = cfEnv.PREVIEW_SECRET ?? '';

export default buildConfig({
  i18n: {
    // Restricting supportedLanguages to ja pins the admin UI language regardless
    // of browser detection, which is what makes the date picker load the
    // date-fns ja locale (month/weekday names in the calendar).
    supportedLanguages: { ja },
    fallbackLanguage: 'ja',
  },
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
      // admin を host の root に置くので、import map も admin ディレクトリではなく (payload) 直下。
      importMapFile: path.resolve(dirname, 'app/(payload)/importMap.js'),
    },
    livePreview: {
      url: createPreviewURLFactory({
        webOrigin,
        resolvers: [
          draftPreviewRoute({ webOrigin, slug: 'news', previewSecret, buildPath: (data) => `/news/preview/${data.id}` }),
          draftPreviewRoute({ webOrigin, slug: 'works', previewSecret, buildPath: (data) => `/works/preview/${data.id}` }),
          draftPreviewRoute({ webOrigin, slug: 'blog', previewSecret, buildPath: (data) => `/blog/preview/${data.id}` }),
          draftPreviewRoute({ webOrigin, slug: 'gallery', previewSecret, buildPath: () => '/gallery/preview' }),
          draftPreviewRoute({ webOrigin, slug: 'logs', previewSecret, buildPath: () => '/log/preview' }),
        ],
      }),
      collections: ['news', 'works', 'blog', 'gallery', 'logs'],
    },
    get autoLogin() {
      if (process.env.NODE_ENV !== 'development') return false;

      return {
        email: 'dev@napochaan.com',
        password: 'password',
        prefillOnly: true,
      };
    },
  },
  // cms は admin 専用ホストなので admin を root(`/`)で配信する(`/collections/<slug>`, `/login`, `/logout`)。
  // REST は既定の `/api` のまま。`/api/*` の route handler は静的セグメントなので `[[...segments]]` より優先される。
  routes: { admin: '/' },
  cors: allowedOrigins,
  csrf: allowedOrigins,
  collections: [Users, Media, News, Works, Blog, Gallery, Logs],
  globals: [Profile, Home],
  editor: lexicalEditor({ features: blogEditorFeatures }),
  secret,
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: sqliteD1Adapter({
    binding: d1,
    migrationDir: path.resolve(dirname, '..', 'migrations'),
    push: false,
  }),
  plugins: [
    cloudflareAccessPlugin({ teamDomain: cfEnv.CF_ACCESS_TEAM_DOMAIN, aud: cfEnv.CF_ACCESS_AUD }),
    r2Storage({
      bucket: r2,
      collections: {
        media: true,
      },
    }),
    seoPlugin({
      // `logs` is intentionally omitted: the plugin injects a `meta` group field
      // that collides with the logs collection's own `meta` field (DuplicateFieldName
      // at boot), and logs entries have no public detail page (they resolve to /log).
      collections: ['news', 'works', 'blog', 'gallery'],
      uploadsCollection: 'media',
      tabbedUI: true,
      generateTitle: ({ doc }) => `napochaan — ${doc.title as string}`,
      generateDescription: ({ doc }) => (doc.excerpt as string) ?? '',
    }),
  ],
  // `pnpm payload:seed` (= `payload seed`) runs the named `script` export in
  // src/seed.ts. See https://payloadcms.com/docs/configuration/overview#custom-bin-scripts
  bin: [
    {
      scriptPath: path.resolve(dirname, 'seed.ts'),
      key: 'seed',
    },
    { scriptPath: path.resolve(dirname, 'seed', 'export.ts'), key: 'seed:export' },
    { scriptPath: path.resolve(dirname, 'seed', 'import.ts'), key: 'seed:import' },
    { scriptPath: path.resolve(dirname, 'seed', 'import-prod.ts'), key: 'seed:import:prod' },
    // Fails (exit 1) when D1 has applied migrations missing from migrations/ — see docs/migration-rollback.md.
    { scriptPath: path.resolve(dirname, 'migrate-drift', 'check-drift.ts'), key: 'migrate:check-drift' },
  ],
});
