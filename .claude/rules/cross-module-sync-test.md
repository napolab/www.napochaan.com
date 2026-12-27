# Cross-Module Constant Sync: Assert With a Test

When two modules must keep a list/constant in 1:1 sync, a comment saying "keep in sync with X" is not enforcement. Export the canonical value from one side and assert equality in a test that imports both.

## Pattern

```typescript
// side A (canonical or co-canonical) — export the list
export const PRELOADED_LANGUAGE_KEYS = ['typescript', 'tsx', 'css', 'json', 'bash'] as const;

// side B's test — import both, assert 1:1
expect(Object.keys(CODE_LANGUAGES)).toEqual([...PRELOADED_LANGUAGE_KEYS]);
```

A hand-copied literal in the test (`toEqual(['typescript', ...])`) only pins one side — it does not fail when the *other* module drifts. The assertion must import from both modules.

## When a Literal Cannot Be Derived

Some values must stay literal for tooling (e.g. dynamic `import('@shikijs/langs/typescript')` paths must be literal for the bundler). In that case keep the literal AND the exported list adjacent in the same file with a comment binding them, and let the cross-module test cover the inter-module drift.

## Known Sync Pairs in This Repo

| Pair | Test |
| --- | --- |
| `CODE_LANGUAGES` (apps/cms/src/blocks/code) ↔ Shiki `PRELOADED_LANGUAGE_KEYS` — both the cms preview highlighter (apps/cms/src/components/rich-text/converters/code/highlighter) and the public one (apps/web/src/components/rich-text/converters/code/highlighter) | `apps/cms/src/blocks/code/code.test.ts` (imports the web highlighter across workspaces by relative path) |
| `NodeTypes` union (apps/web/src/components/rich-text/converters) ↔ `renderBlock` branches (apps/web/src/utils/lexical/to-markdown) | mirrored by hand — add branches to both when adding a block |
| `WORK_TYPE_OPTIONS` (apps/cms/src/collections/fields/work-type) ↔ `type` select options in `Works` (apps/cms/src/collections/works.ts) | `apps/cms/src/lib/mcp/tools/works/works.test.ts` |
| youtube-embed `parseYouTubeVideoID` / `formatYouTubeEmbedMarkdown` (apps/cms/src/blocks/youtube-embed/{parse-url,markdown-format}, write-side validate + MCP export) ↔ web copies (apps/web/src/utils/youtube-embed/{parse-url,markdown-format}, iframe render + llms.txt export) | `apps/web/src/utils/youtube-embed/youtube-embed-sync.test.ts` (imports the cms modules across workspaces, compares outputs on shared fixtures) |
| x-embed `parseXPostURL` / `formatXEmbedMarkdown` (apps/cms/src/blocks/x-embed/{parse-url,markdown-format}, write-side validate + MCP export) ↔ web copies (apps/web/src/utils/x-embed/{parse-url,markdown-format}, widget render + llms.txt export) | `apps/web/src/utils/x-embed/x-embed-sync.test.ts` (imports the cms modules across workspaces, compares outputs on shared fixtures) |
| x-embed reserved height: `xEmbedReserveAt` + `X_EMBED_MAX_WIDTH_PX` / `X_EMBED_MEDIA_INSET_PX` / `X_EMBED_{NARROW,MID,WIDE}_MIN_WIDTH_PX` (apps/web/src/utils/x-embed/reserve, calibrated against measured widget heights) and the custom property names `X_EMBED_RESERVE_PROPERTIES` / `X_EMBED_RESERVE_ATTRIBUTE` (apps/web/src/components/rich-text/converters/x-embed/reserve-style, written by x-embed.astro) ↔ the literal `min-height` calc + `@container` buckets, and the widget `maxWidth: '[550px]'` pre-set on the post's outer box (= `X_EMBED_MAX_WIDTH_PX`), in apps/web/src/components/rich-text/converters/x-embed/styles.css.ts (Panda extracts statically) | `apps/web/src/components/rich-text/converters/x-embed/reserve-css-sync.test.ts` (statically reads styles.css.ts) |
| block-agnostic emphasis `isEmphasisProne` / `escapeEmphasis` / `unescapeEmphasis` / `needsEmphasisEscape` (apps/cms/src/utils/lexical/emphasis — used by both embed formatters and `@lib/mcp/markdown/embed-emphasis` write validation) ↔ web copy (apps/web/src/utils/lexical/emphasis, used by the web embed formatters) | `apps/web/src/utils/lexical/emphasis/emphasis-sync.test.ts` (imports the cms module across workspaces, compares outputs on shared fixtures incl. backslash cases) |
| `PREVIEW_ROOTS` (apps/web/worker/middleware/path-policy/plugins/preview-frame, reused by the cache-control `uncacheable` plugin) ↔ `PREVIEW_PATH_PREFIXES` (apps/web/src/lib/preview/allowed-paths — the draft-mode handshake whitelist) | `apps/web/worker/middleware/path-policy/plugins/preview-frame/preview-frame.test.ts` |
| `CONTENT_MAX_WIDTH_PX` (apps/web/src/themes/layout) ↔ site-shell `maxWidth` literal (apps/web/src/components/site-shell/styles.css.ts) | `apps/web/src/themes/layout.test.ts` |
| `TITLE_JP_VAR` / `TITLE_JP_FAMILY` (apps/web/src/themes/font-vars, imported directly by `titleJP` token and by `<title-font-swap>`) ↔ the `--font-zen-kaku-gothic-new: 'Zen Kaku Gothic New'` custom property declared in apps/web/src/themes/fonts.css (plain CSS, can't import the constant) | `apps/web/src/themes/font-vars.test.ts` (statically reads the fonts.css source) |
| `TITLE_FONT_ATTRIBUTE` / `TITLE_FONT_READY` (apps/web/src/components/page-header/title-font-swap, set by `<title-font-swap>`) ↔ the literal `[data-font="ready"]` selector + `titleJPFallback` default and `(scripting: none)` rule in apps/web/src/components/page-header/styles.css.ts | `apps/web/src/components/page-header/title-font-css-sync.test.ts` (statically reads styles.css.ts) |
| `OG_IMAGE_ROUTE_SUFFIX` (apps/web/src/utils/og/og-image-route) ↔ literal OG route filenames `apps/web/src/pages/<section>/[slug]/opengraph-image-<suffix>.ts` (the hash the Next app's `(site)` route group produced, kept so published OG URLs stay valid — Astro route filenames must be literal) | `apps/web/src/utils/og/og-image-route/og-image-route.test.ts` (asserts each route file exists) |
| `scramble-text.astro` markup (apps/web/src/components/scramble-text, rendered for the `<scramble-text>` element) ↔ React `ScrambleText` markup (same directory, `index.tsx`); the decode itself is shared via `bind-scramble.ts` | `apps/web/src/components/scramble-text/scramble-text.astro.test.ts` (parity through `stripIslands`, which drops the `<scramble-text>` wrapper) |
| `typewriter-text.astro` / `echo-text.astro` / `typography-band.astro` (apps/web/src/components/<name>) ↔ their React originals (`index.tsx`) — hand-mirrored markup inside the custom-element wrapper; behaviour shared via `@utils/typewriter`, `bind-echo.ts`, `bind-band.ts` | each `<name>.astro.test.ts` (`stripIslands(astro) === renderReactMarkup(React)`) |
| `boot-question.astro` / `blank-dim.astro` (apps/web/src/components/loading-overlay/boot-question, gallery-archive/blank-dim) ↔ React BootQuestion / BlankDim first render | through the hosts' parity tests (`boot-console.astro.test.ts`, `gallery-archive.astro.test.ts`) |
| WebMCP `list_entries` `LIST_SECTIONS` (apps/web/src/utils/webmcp/tools/list-entries) ↔ the Markdown twin routes `apps/web/src/pages/<section>.md.ts` | `apps/web/src/utils/webmcp/tools/tools.test.ts` (asserts each route file exists) |
| `CLIENT_LEAF_ELEMENTS` (apps/web/src/test-utils/island-parity) ↔ the custom element tags defined by `components/**/element.ts` | mirrored by hand — add the tag when you add an element (`stripIslands` / `leafElementsOf` depend on it) |
| `DISCOVERY_PATHS` (apps/web/src/utils/agent-discovery/facts) ↔ the route files `apps/web/src/pages/<path>.ts`; `SITE_ICON.sizes` ↔ the pixel size of `apps/web/public/icon.png` | `apps/web/src/utils/agent-discovery/facts/facts.test.ts` (asserts each route file exists; reads the PNG header) |
| `MARKDOWN_TWINS` / `FEEDS` (apps/web/src/utils/agent-discovery/build-read-site-skill, the SKILL.md agents read) ↔ the `*.md.ts` twin and `*/rss.xml.ts` feed routes under `apps/web/src/pages` | `apps/web/src/utils/agent-discovery/build-read-site-skill/build-read-site-skill.test.ts` (lists the route files) |
| `SECURITY_HEADERS` (apps/web/worker/middleware/security-headers, Worker responses) ↔ the `/*` rule in `apps/web/public/_headers` (static assets never reach the Worker) | `apps/web/src/utils/security-headers/security-headers-sync.test.ts` (reads `_headers`; node env, the workers pool has no fs) |
| `MIME_BY_EXT` (apps/cms/src/lib/mcp/upload-url, the extensions the MCP upload accepts) ↔ `upload.mimeTypes` of `Media` (apps/cms/src/collections/media.ts) | `apps/cms/src/lib/mcp/upload-url/upload-url.test.ts` (every type must be accepted by the collection) |

Add new pairs to this table when you introduce one. When the two sides live in different workspaces (apps/web ↔ apps/cms), the test imports the other side by relative path (`../../../../cms/src/...`) — both apps' vitest/tsgo resolve it.
