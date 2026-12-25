# VoltPath MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a locally verifiable UK-first static energy site and the first working version of VoltPath's own Git-based publishing engine.

**Architecture:** An npm-workspaces monorepo. `apps/web` is an Astro static site; `apps/admin` is a Preact/Vite SPA served by `services/cms-api`, a Cloudflare Worker using Hono. Published content lives in Git, drafts in D1, media in R2. A dev-only fixture content adapter and dev login let the whole admin be exercised locally without production credentials.

**Tech Stack:** Node 24, npm workspaces, TypeScript strict, Astro 7, Preact 11, Vite 8, Hono 5, Zod 4, YAML, Vitest 5, Wrangler 4, Playwright/Chrome, Cloudflare Workers Static Assets, D1, R2, GitHub App.

**Spec:** `docs/superpowers/specs/2026-12-25-voltpath-design.md`

## Global Constraints

- Everything user-facing on the public site is UK English; engineering documentation may be English.
- No WordPress, PHP, MySQL, comments, plugin marketplace, arbitrary JS from the editor, or user accounts.
- No invented authors, credentials, tests, statistics, affiliate relationships, legal entities, or direct contact details. Trust pages carry a visible pre-launch notice until the owner completes `docs/prelaunch-checklist.md`.
- Published content is Markdown + strict frontmatter under `apps/web/src/content/`; the file basename is the slug and there is no slug field in frontmatter.
- Frontmatter unknown keys are rejected; dates are date-only strings; author default is `voltpath-editorial`; topics are `solar`, `battery-storage`, `backup-power`, `energy-efficiency`.
- Calculator logic is pure, tested, explicit-input only, GBP/kWh, with no hard-coded changing tariffs or savings promises.
- Public asset requests must not invoke the dynamic API or read D1.
- Admin write endpoints require a session; browser code never receives GitHub tokens/secrets.
- `DEV_AUTH`/fixture behavior is impossible unless `ENVIRONMENT === "development"`.
- No production secrets committed. No Cloudflare deployment or DNS change is attempted.
- Use npm (the globally available package manager); set the npm cache locally if the environment's user cache is not writable.
- Commit after each task. Do not push or deploy automatically.

## Review Focus

- **Markdown can contain raw HTML/links:** editor and seeded content must not execute scripts when rendered on the site or in admin preview. Tests assert sanitised output and `javascript:` URLs are removed.
- **Calculator inputs can be blank, zero, negative, huge, e/E notation, or non-numeric:** output must never be `NaN`, `Infinity`, or a misleading zero. Tests cover each invalid family and boundary.
- **Publish is not atomic across Git and D1:** a failed/conflicting Git commit must keep the draft and return an error; deleting a draft after a successful commit may only produce a cleanup warning. Tests assert ordering and both failure paths.
- **Auth boundary and owner-only allowlist:** unauthenticated writes, disallowed GitHub logins, wrong OAuth state, cross-origin mutations, and production requests with dev flags must not succeed. Tests cover each.
- **Path traversal and malformed dates:** slugs containing `..`, slashes, URL-unsafe characters, and impossible dates must be rejected before Git path construction or URL generation. Tests cover date ordering and slug validation.

---

### Task 1: Workspace foundation and shared content contracts

**Files:**
- Create: `package.json`, `.gitignore`, `.npmrc`, `tsconfig.base.json`, `vitest.config.ts`
- Create: `packages/content-model/package.json`, `tsconfig.json`, `src/index.ts`, `src/topics.ts`, `src/schemas.ts`, `src/serialization.ts`, `src/paths.ts`, `src/content-model.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `TOPICS`, `TOPIC_SLUGS`, `TopicSlug`; `articleFrontmatterSchema`, `pageFrontmatterSchema`, `menuConfigSchema`, `redirectsSchema`; types `ArticleFrontmatter`, `PageFrontmatter`, `MenuConfig`, `RedirectRule`; `parseEntry(kind, markdown)`, `serializeEntry(kind, frontmatter, body)`; `CONTENT_PATHS`, `isValidSlug(slug)`.

- [ ] **Step 1: Create the workspace files and package manifests.** Root `package.json` uses `"private": true`, workspaces `["apps/*", "services/*", "packages/*"]`; scripts `test`, `build`, `check`, `dev:web`, `dev:admin`, `dev:cms`. `.gitignore` includes `node_modules/`, `dist/`, `.astro/`, `.wrangler/`, `.dev.vars`, `PROJECT_MEMORY.md`, `.npm-cache/`. `.npmrc` sets `cache=.npm-cache`. Root dev dependencies: `typescript`, `vitest`, `@playwright/test`. Shared package depends on `zod` and `yaml`; exports `./src/index.ts`.
- [ ] **Step 2: Write failing schema tests** in `content-model.test.ts` with these assertions:
  - valid article defaults: author `voltpath-editorial`, `featured: false`, `tags: []`, `draft: false`;
  - missing `title`, two-character title, 181-character description, unknown topic, unknown top-level key all fail;
  - `image: { src: "https://media.voltpath.co.uk/a.webp" }` without non-empty alt fails;
  - `updatedAt: "2026-12-24"` before `publishedAt: "2026-12-25"` fails;
  - invalid calendar dates (`2026-02-30`, month 13) fail;
  - menu item label 41 chars fails; unsafe `href` such as `javascript:alert(1)` fails; duplicate redirect `from` fails;
  - `serializeEntry("article", valid, "Body")` → `parseEntry("article", ...)` round-trips defaults and body with one trailing newline; CRLF input parses to LF/normalised body.
- [ ] **Step 3: Run tests and confirm the module is missing/failing.** Run `npm test -- packages/content-model` (or the root `vitest run` filter). Expected: import/module failure.
- [ ] **Step 4: Implement the content model.** Use Zod strict objects, a date-only string validator with real calendar checks (reject `2026-02-30`), and `superRefine` for `updatedAt >= publishedAt`. Define dates accepting YAML Date values only by normalising to `YYYY-MM-DD` before validation; serializer always writes strings. `serializeEntry` uses canonical field order, `yaml.stringify(..., { lineWidth: 0 })`, LF endings, and one trailing newline. `parseEntry` validates the kind, requires opening/closing `---`, parses YAML, validates, and normalises the body. Reject slugs not matching `^[a-z0-9]+(?:-[a-z0-9]+)*$`. Export `assertSafeMarkdown` which rejects NUL/control characters except tab/LF/CR and `<script`/`<iframe` tags; raw HTML rendering is additionally sanitised at display time in Tasks 2/8.
- [ ] **Step 5: Run the content-model tests and typecheck.** Run `npm test -- packages/content-model` and `npx tsc -p packages/content-model/tsconfig.json --noEmit`. Expected: all pass, zero errors.
- [ ] **Step 6: Commit.** `git add` the listed files and commit `feat: add workspace foundation and content contracts`.

### Task 2: Astro shell, design system, and SEO layout

**Files:**
- Create: `apps/web/package.json`, `astro.config.mjs`, `tsconfig.json`, `src/env.d.ts`, `src/styles/global.css`
- Create: `apps/web/src/layouts/BaseLayout.astro`, `src/components/{Logo,SiteHeader,SiteFooter,Seo,ArticleCard,TopicCard,ToolCard,SectionHeading,EnergyDiagram,Callout,Breadcrumbs}.astro`
- Create: `apps/web/src/data/site.ts`, `src/data/menus.json`, `src/data/redirects.json`, `src/pages/index.astro`, `src/pages/404.astro`
- Create: `apps/web/public/favicon.svg`, `_headers`

**Interfaces:**
- Consumes: `@voltpath/content-model`; `menus.json` validated by `menuConfigSchema`.
- Produces: `BaseLayout` props `{ title, description, canonical?, image?, noindex?, type?, jsonLd?, breadcrumbs? }`; nav/footer render from `menus.json`; visual classes/styles used by later pages.

- [ ] **Step 1: Scaffold the Astro package and config.** Dependencies: `astro`, `@astrojs/sitemap`, `@astrojs/rss`, `rehype-sanitize`, `@fontsource-variable/manrope`, `@fontsource-variable/newsreader`. `astro.config.mjs` sets `output: "static"`, `site` from `PUBLIC_SITE_URL` (default `http://localhost:4321`), sitemap integration, and `markdown.rehypePlugins: [[rehypeSanitize, markdownSanitizeSchema]]`. The schema must preserve headings, paragraphs, lists, links, tables, code/pre, blockquote, strong/em, hr, images, and `className` on code/pre.
- [ ] **Step 2: Implement the design system.** Warm off-white (`#f4f1e8` family), dark evergreen/graphite ink, lime accent used sparingly, serif display headings (Newsreader), sans UI/body (Manrope); type scale, 12-column-friendly max width, responsive breakpoints, visible `:focus-visible`, skip link, reduced-motion rule, `.prose` styles for Markdown tables/code/blockquotes, print-friendly basics. No external images/fonts/CDNs.
- [ ] **Step 3: Implement `Seo.astro` and `BaseLayout.astro`.** Deterministic `<title>`, description, canonical from `Astro.site` + pathname (trailing slash normalized), robots `noindex` when set, OG/Twitter meta, optional article `article:published_time`/`article:modified_time`, JSON-LD scripts from typed objects, and a global `WebSite`/`Organization` identity with the editorial team. Render skip link, header, `<main id="main">`, footer and no unapproved third-party scripts. Header mobile navigation must work without JS (`<details>` or a responsive wrapping nav).
- [ ] **Step 4: Create shared components and homepage.** Home: compact header/nav; editorial hero with the headline “Home energy decisions that add up.”, short UK-first explanation, primary CTA to `/tools/`, secondary to `/guides/`; original SVG “energy flow” graphic; three calculator cards; four topic cards; selected guides slot; concise independent-editorial/affiliate-launch note. 404 gets clear recovery links and `noindex`. Ensure no fake stats/badges.
- [ ] **Step 5: Add site URL/env helpers and build.** Implement `src/lib/url.ts` (`absoluteUrl(path)`, `canonicalPath(pathname)` with tests in Task 3). Run `npm run build --workspace @voltpath/web` and `npm run check --workspace @voltpath/web` (add `astro check` and `@astrojs/check` dev dependency). Expected: build succeeds; inspect `dist/index.html` contains canonical/meta/JSON-LD/header/nav and no `<script>` except none on home.
- [ ] **Step 6: Commit.** `feat(web): add Astro shell, design system and homepage`.

### Task 3: Content collections, articles, topic hubs, trust pages, and indexes

**Files:**
- Create: `apps/web/src/content.config.ts`, `src/content/articles/*.md` (6), `src/content/pages/{about,editorial-policy,affiliate-disclosure,privacy,terms,contact}.md`, `src/data/authors.ts`, `src/data/tools.ts`
- Create: `apps/web/src/lib/{content.ts,url.ts,redirects.mjs}` and `src/lib/content.test.ts`, `src/lib/url.test.ts`
- Create: `src/pages/{solar,battery-storage,backup-power,energy-efficiency}.astro`, `src/pages/guides/index.astro`, `src/pages/guides/[slug].astro`, `src/pages/[slug].astro`, `src/pages/authors/[slug].astro`, `src/pages/tools/index.astro`, `src/pages/rss.xml.ts`, `src/pages/robots.txt.ts`
- Create: `apps/web/src/components/{TopicHub,ArticleLayout,TrustPage}.astro`; `apps/web/scripts/generate-redirects.mjs`; `apps/web/public/_redirects`

**Interfaces:**
- Consumes: shared schemas, `TOPICS`, helpers from Task 2, tool metadata.
- Produces: static routes for all topics, guides, pages, author, tools index, RSS, robots; `getPublishedArticles()`, `getArticlesByTopic(topic)`, `getRelatedArticles(entry)`, `formatDate(date)`, `readingTime(body)`; `@astrojs/sitemap` output; redirects generated from `src/data/redirects.json`.

- [ ] **Step 1: Write tests for content selectors and URLs.** `getPublishedArticles` excludes `draft: true` and sorts descending by `publishedAt`; `getArticlesByTopic` filters; `readingTime` handles short/long text with a deterministic minimum; `formatDate("2026-12-25")` shows `25 December 2026`; `absoluteUrl("/tools/")` uses `Astro.site` configured test site; `canonicalPath` normalises duplicate slashes and ensures trailing slash. Expected fail initially.
- [ ] **Step 2: Implement `content.config.ts` and selector/URL helpers.** Glob loaders for `articles/*.md` and `pages/*.md` with `articleFrontmatterSchema`/`pageFrontmatterSchema`. Use content IDs as slugs. `authors.ts` exports a single `voltpath-editorial` identity: name “VoltPath Editorial”, description making no credential claims. `tools.ts` defines the three tools with path, name, short description, and “UK context” chips.
- [ ] **Step 3: Write six substantive starter guides.** Use Markdown only, frontmatter validated. Titles/slugs:
  1. `is-a-home-battery-worth-it-uk` — value comes from avoided import cost vs export, losses, load profile; no blanket payback claim.
  2. `how-to-read-home-battery-specs` — kWh vs kW, DoD, round-trip efficiency, continuous/peak power, warranty/cycle assumptions.
  3. `home-battery-vs-generator-backup` — noise, fuel, maintenance, automatic switchover, capacity/runtime trade-offs; safety note to use qualified installers.
  4. `solar-self-consumption-uk` — why self-consumption and exports both matter; metering/tariff check; example uses clearly labelled hypothetical inputs only.
  5. `solar-payback-worked-example-uk` — worked arithmetic with hypothetical inputs, formula, limitations (no inflation/discounting/degradation), link to calculator; no current tariff claim.
  6. `home-backup-loads-checklist-uk` — list essential loads, startup/surge, fridge/freezer, heating/medical considerations; advise qualified advice for fixed wiring; avoid unsafe DIY instructions.
  Each 700–1,200 words, with sections, practical bullets/table where useful, sources section linking only real authoritative pages actually checked (e.g. Ofgem SEG guidance, MCS consumer guidance, GOV.UK energy advice), and an estimate/education disclaimer. Cite no invented statistics. Each links to the relevant calculator/topic and at least two related guides.
- [ ] **Step 4: Write trust pages in pre-launch form.** Each has clear title/description. Include: about = who/what, no fake experience claims; editorial policy = evidence hierarchy, estimates, corrections via public GitHub repo, AI-assisted initial drafts disclosed and human review expected before publication; affiliate disclosure = no active relationships at launch, future links will be marked/sponsored; privacy = current no analytics/ads/accounts/non-essential cookies and GitHub as current contact channel, pre-launch notice that controller details/direct contact are supplied before launch; terms = pre-launch information-only site and no sales/accounts, final wording to be completed before launch; contact = public GitHub profile/issue tracker, no invented email/phone. Put owner tasks in `docs/prelaunch-checklist.md`.
- [ ] **Step 5: Implement templates and pages.** Topic hubs (`/solar/` etc.) using explicit route files import `TopicHub.astro`; guides index; guide detail with breadcrumbs, article header, reading time, published/updated dates, sources styling via Markdown, sources not fabricated, `BlogPosting` + `BreadcrumbList` JSON-LD, related articles, back-to-topic link. `[slug].astro` only emits page slugs from the pages collection and uses `TrustPage.astro`; authors page; tools index lists all three; 404 remains. Add `robots.txt.ts` allowing public pages and Sitemap line from `Astro.site`; exclude `/admin` (not on this host anyway). RSS uses published articles and `context.site`. Add article and topic OG metadata fallback. `sitemap` integration should include only generated public routes.
- [ ] **Step 6: Implement safe redirects generation.** `src/data/redirects.json` starts as `[]`; script validates via `redirectsSchema` and writes `public/_redirects`; root `prebuild`/`build` path runs it. Add one test that a redirect from `/old-guide/` to `/guides/` generates a `301` line (use exported pure `renderRedirects(rules)` for the test) and unsafe external/`javascript:` targets fail. Keep `public/_redirects` valid.
- [ ] **Step 7: Run checks and build.** `npx tsc`/tests, `astro check`, `npm run build -w @voltpath/web`. Verify `dist/sitemap-0.xml`/sitemap index contains all six guides and hubs; `dist/rss.xml` has items; `dist/robots.txt` points at the sitemap; only intended files/pages exist. Search dist for a known pre-launch phrase and no active ad/analytics scripts.
- [ ] **Step 8: Commit.** `feat(web): add content, topic hubs, trust pages and indexes`.

### Task 4: Three working calculators

**Files:**
- Create: `apps/web/src/lib/calculators.ts`, `apps/web/src/lib/calculators.test.ts`
- Create: `apps/web/src/components/{NumberField,BatteryRuntimeCalculator,BackupSizingCalculator,SolarPaybackCalculator}.astro`, `src/scripts/calculator-client.ts`
- Create: `apps/web/src/pages/tools/{battery-runtime-calculator,backup-battery-sizing-calculator,solar-payback-calculator}.astro`
- Modify: `apps/web/src/data/tools.ts`

**Interfaces:**
- Consumes: design system, `BaseLayout`, `Breadcrumbs`, tool metadata.
- Produces: `calculateBatteryRuntime(input): CalculationResult<RuntimeOutput>`, `calculateBackupCapacity(input): CalculationResult<SizingOutput>`, `calculateSolarPayback(input): CalculationResult<SolarOutput>`; output includes numeric fields and formatted display strings sufficient for DOM; `CalculationResult<T> = { ok: true; value: T } | { ok: false; errors: Record<string,string> }`; `parseNumber(input: string): number | null`; `formatHours`, `formatGBP`, `formatKwh`.

- [ ] **Step 1: Write failing unit tests** covering:
  - battery: 10 kWh, DoD 90%, efficiency 90%, load 500 W → usable AC 8.1 kWh, runtime 16.2 h; exact boundaries 1,000 kWh/100%/100%/100,000 W succeed; blank/0/negative/over-max/NaN/`Infinity`/comma decimal fail with field errors and no numeric output.
  - backup sizing: load 500 W, 8 h, DoD 80%, efficiency 90%, reserve 20% → `(0.5×8/0.9)×1.2/0.8 = 6.666…` kWh nominal; rounding only in display, not intermediate; cost/share errors.
  - solar: cost £8,000, generation 4,000 kWh, self-consumption 50%, import 25p, export 10p, maintenance £0 → savings £600, payback 13.333… years, 20-year simple benefit £4,000; zero savings → `{ paybackYears: null }` not Infinity; cost 0 fail; share 101 fail; maintenance included.
  - `parseNumber("1,5")`/`parseNumber("")` → null; `parseNumber(" 12.5 ")` → 12.5.
- [ ] **Step 2: Run tests and verify failure.** `npx vitest run apps/web/src/lib/calculators.test.ts`. Expected: module missing.
- [ ] **Step 3: Implement the pure functions** in `calculators.ts`. Validate finite numeric fields with explicit min/max; collect all field errors instead of throwing; round only via formatting helpers. Solar payback returns `null` when annual benefit ≤ 0. Avoid unsafe exponent parsing (`1e309` → invalid). Export plain typed interfaces.
- [ ] **Step 4: Build the UI components.** Each page has: breadcrumbs, H1, lead, form with labelled numeric inputs, units in labels/hints, example defaults that are clearly hypothetical, Calculate and Reset buttons, results region with `aria-live="polite"`/status, formula “How this is estimated” section, source-of-inputs caveat, links to related guide, `WebApplication` JSON-LD. Use one delegated client script (`calculator-client.ts`) reading `data-calculator` forms and mapping field names to the pure functions; invalid input shows field errors and clears stale outputs. No network requests. Keep a `<noscript>` note with the formula so the page is still informative.
- [ ] **Step 5: Verify interactivity and no-result edge states.** Run unit tests, Astro check, build. Manually/Playwright: valid result appears; changing to zero/blank clears prior result and shows an error; reset restores defaults; keyboard tab order reaches all fields/buttons. Commit only after tests/build pass.
- [ ] **Step 6: Commit.** `feat(web): add tested home energy calculators`.

### Task 5: Public-browser smoke tests and visual pass

**Files:**
- Create: `apps/web/tests/public-smoke.spec.ts`, `apps/web/playwright.config.ts`, `apps/web/scripts/generate-og.mjs`, `apps/web/public/og-default.png`
- Modify: `apps/web/package.json`, `apps/web/src/layouts/BaseLayout.astro`, `apps/web/src/styles/global.css`

**Interfaces:**
- Consumes: built public site.
- Produces: repeatable browser checks for routes, SEO, calculators, mobile overflow, no console errors; default OG image/shape.

- [ ] **Step 1: Add Playwright test config.** Use `@playwright/test`; run `astro preview --host 127.0.0.1 --port 4321` as `webServer`; prefer installed Chrome channel when available (fallback to Playwright Chromium). Set `PUBLIC_SITE_URL=http://127.0.0.1:4321` for test builds if needed.
- [ ] **Step 2: Add browser smoke tests.** Load `/`, `/solar/`, a guide, `/tools/solar-payback-calculator/`, `/about/`, `/does-not-exist/`; assert H1, canonical, title, no page errors, no console errors; calculator fill → expected visible result → invalid input clears result/error shown; all internal nav links on home point to generated routes (collect and HEAD/GET; skip `mailto:`/external); set 390px viewport and assert `document.documentElement.scrollWidth <= window.innerWidth + 1` on key pages; verify 404 response. Assert guide page JSON-LD parses and includes headline.
- [ ] **Step 3: Generate the default social card/favicons.** `generate-og.mjs` uses a committed SVG or sharp (already an Astro transitive dependency; pin as dev dependency if imported) to output 1200×630 PNG with brand/title; use it as fallback OG image and add `og:image:alt`. Confirm `BaseLayout` uses real article image when present otherwise `/og-default.png`.
- [ ] **Step 4: Run build + Playwright and inspect screenshots at 1440 and 390 widths.** Fix overflow, contrast, focus, spacing, wrapping, and broken links. Record pass output for final report.
- [ ] **Step 5: Commit.** `test(web): add browser smoke coverage and social card`.

### Task 6: CMS Worker foundation, configuration, and auth primitives

**Files:**
- Create: `services/cms-api/package.json`, `tsconfig.json`, `wrangler.jsonc`, `.dev.vars.example`, `migrations/0001_initial.sql`
- Create: `services/cms-api/src/{index.ts,app.ts,env.ts,types.ts}`, `src/services/auth.ts`, `src/lib/{cookies.ts,jwt.ts,http.ts}`, `src/lib/auth.test.ts`
- Create: `services/cms-api/src/routes/health.ts`, `routes/auth.ts`
- Create: `services/cms-api/README.md`

**Interfaces:**
- Consumes: `@voltpath/content-model`.
- Produces: `Env` binding/vars interface; `CmsAppDeps` for injected services/now/random; `createApp(deps): Hono`; `AuthService` with `getSession`, `requireSession`; cookie signing/verification using HMAC-SHA256; GitHub App JWT and installation-token functions (used Task 7); routes `/api/health`, `/api/auth/*`.

- [ ] **Step 1: Scaffold the Worker package.** Dependencies: `hono`, `zod`, `@voltpath/content-model`; dev dependencies: `wrangler`, `@cloudflare/workers-types`. `wrangler.jsonc` has name `voltpath-cms`, main `src/index.ts`, compatibility date, assets directory `../admin/dist` (Task 8; build may be absent initially), `run_worker_first: ["/api/*"]`, SPA fallback, D1 binding `DB`, R2 binding `MEDIA`, vars `ENVIRONMENT`, `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH`. `.dev.vars.example` lists variable names with no real secrets. Migration defines `drafts` and `media` tables.
- [ ] **Step 2: Write auth helper tests.** Assert: signed session cookie round-trips; tampering fails; expired session fails; OAuth state mismatch is rejected; allowlist is exact (case-sensitive login or numeric ID as specified in env), unauthenticated write is 401; changing Origin on POST yields 403; `DEV_AUTH=true` with `ENVIRONMENT=production` never enables dev login (expected 404/403); `/api/health` hides secret values. Also test app JWT header/claims and installation-token caching with mocked fetch/time if implemented in this task.
- [ ] **Step 3: Run tests and confirm failure.** Expected: module/routes missing.
- [ ] **Step 4: Implement pure helpers and AuthService.** Cookie format `<base64url(payload)>.<base64url(sig)>`; constant-time signature verification via WebCrypto; session payload `{ sub, login, exp }`; 7-day expiry. OAuth state cookie random 32 bytes; verify state before code exchange. Use Hono cookies or explicit `Set-Cookie` consistent across local/prod. Mutating origin check helper. `createApp` returns JSON 404 for unknown `/api/*`, JSON errors `{ error: { code, message, fields? } }` with no stack/secrets.
- [ ] **Step 5: Implement auth routes and health.** `/api/auth/login` builds GitHub authorize URL from `GITHUB_CLIENT_ID` with `redirect_uri=<origin>/api/auth/callback`; `/callback` exchanges code at GitHub, fetches `/user`, verifies allowlist, sets session, redirects to `/`; `/me`; `/logout`; local-only `/dev-login` (must be guarded in both route registration and runtime check). Use injected fetch for tests. `/api/health` returns environment, repo, `devAuth` boolean only; do not call GitHub for liveness. `index.ts` exports `default { fetch(request, env, ctx) }` using `createApp(createDeps(env))`.
- [ ] **Step 6: Test and typecheck.** Run auth tests, `npx tsc -p services/cms-api/tsconfig.json --noEmit`, and `npx wrangler deploy --dry-run --outdir dist` from `services/cms-api` if the admin build is absent only after Task 8; until then configure assets or build later. Commit `feat(cms): add Worker foundation and auth primitives`.

### Task 7: Storage adapters, content/media, publishing, menus/redirects API

**Files:**
- Create: `services/cms-api/src/services/{content-store.ts,github-store.ts,fixture-store.ts,drafts.ts,media.ts,site-files.ts}`
- Create: `services/cms-api/src/github.ts`, `src/routes/{entries,drafts,publish,media,site-files}.ts`
- Create: `services/cms-api/src/*.test.ts`, `src/fixtures/entries.ts`
- Modify: `services/cms-api/src/app.ts`, `src/index.ts`

**Interfaces:**
- Consumes: auth, content model, GitHub fetch helpers.
- Produces: `ContentStore` interface: `list(kind)`, `get(kind,id)`, `commit(kind,id,markdown,message)`; `SiteFilesStore` read/commit menus/redirects; `DraftStore` get/put/delete/list; `MediaStore` put/list/get. Routes in spec §9. GitHub adapter uses owner/repo/branch, base64 contents API, existing SHA for updates, maps 409/422/5xx safely; fixture adapter uses an in-memory seeded map plus a commit sequence. Publishing validates via shared schema, calls store.commit first, then draft.delete.

- [ ] **Step 1: Write failing route/service tests.** Fake in-memory stores; assert:
  - GET entries returns published items + `hasDraft`; draft endpoint returns a draft over committed content; new draft saves and appears in list; invalid frontmatter returns 422 with field names and does not overwrite a valid draft.
  - Publish valid article: commit called exactly once with canonical Markdown and path `apps/web/src/content/articles/<slug>.md`, then draft deleted; result 200 with entry metadata.
  - Publish with store conflict (`ConflictError`): 409, draft remains, no success response; publish with generic store error: 502/503 safe message, draft remains.
  - Commit succeeds but draft delete fails: 200 with `cleanupWarning`, entry committed; no second commit.
  - Slug traversal (`../x`, `a/b`, uppercase/underscore/unicode) → 422 before store calls; page kind uses pages path; publishes cannot target non-allowlisted repo paths.
  - Media rejects >8 MiB/text/SVG/HTML; records JPEG/PNG/WebP via fake R2 and returns a public `src`; list works. Menu/redirect PUT validates before commit, requires auth, and conflicts propagate without overwriting.
  - GitHub unit tests with `fetch` mock: RS256 JWT creation/claims, OAuth token exchange, `/user`, installation-token mint/cache, contents read base64, create vs update using SHA, conflict and 401 mapping, and that error text excludes token values.
- [ ] **Step 2: Run tests and confirm failure.**
- [ ] **Step 3: Implement the stores and routes.** D1 draft store upserts JSON payload and timestamps with ISO UTC; list queries combine committed entries and drafts without allowing draft-only items to masquerade as published (list may show draft-only as `Draft` status with id); media metadata in D1 plus R2 put/get. GitHub reads public repo content via installation token when configured; for local read without configuration use clearly handled 503. Do not log body/secrets. Validate multipart file type and extension; check magic bytes for JPEG/PNG/WebP/GIF/AVIF using DataView. Avoid path traversal via `isValidSlug`. Menus/redirects files validated with shared schemas. Settings route returns non-secret config only.
- [ ] **Step 4: Implement worker wiring for production and dev.** Production requires GitHub env; if incomplete, `/api/entries` and writes return 503 with owner-action message, while `/api/health` stays up. Dev (`ENVIRONMENT=development` and `DEV_AUTH=true`) may use fixture store for entries and an in-memory site-files store only when `CONTENT_BACKEND=fixture`; default dev behavior otherwise still GitHub when configured. Fixture entries cover one published article and one published page. Fail closed if fixture flag appears outside development.
- [ ] **Step 5: Run tests/typecheck/dry-run build.** Confirm all pass; `wrangler deploy --dry-run` with a temporary empty admin dist or after Task 8.
- [ ] **Step 6: Commit.** `feat(cms): add Git/D1/R2 publishing services and API`.

### Task 8: Admin SPA foundation, auth, entry lists and editor

**Files:**
- Create: `apps/admin/package.json`, `index.html`, `vite.config.ts`, `tsconfig.json`, `src/{main.tsx,app.tsx,api.ts,router.ts,styles.css}`, `src/components/{AppShell,Field,MarkdownPreview,Toast,Dialog}.tsx`
- Create: `apps/admin/src/pages/{Login,Dashboard,EntryList,EntryEditor,NotFound}.tsx`
- Create: `apps/admin/src/lib/{markdown.ts,validation.ts}`; admin tests

**Interfaces:**
- Consumes: API from Tasks 6–7; shared types/schemas.
- Produces: built SPA at `apps/admin/dist`; history routes `/login`, `/articles`, `/articles/new`, `/articles/:id`, `/pages/...`, `/media`, `/menus`, `/redirects`, `/settings`; `apiFetch<T>`; `renderMarkdownPreview(markdown): string` using `marked` + `DOMPurify`; entry form types matching shared frontmatter.

- [ ] **Step 1: Scaffold Preact/Vite app.** Dependencies: `preact`, `marked`, `dompurify`, `@voltpath/content-model`; Vite dev server proxies `/api` to `http://127.0.0.1:8787`; build `dist`. Single stylesheet implementing a readable owner workspace (sidebar/nav, top bar, forms, tables, buttons, status badges, responsive mobile nav). No external fonts/CDNs.
- [ ] **Step 2: Implement API client/router/auth.** `apiFetch` parses JSON errors, throws typed `ApiError` with fields/status, and sends `credentials: "same-origin"`. App boot calls `/api/auth/me`: unauth → login screen; login screen GitHub button (`/api/auth/login`), dev button only if `/api/health` says `devAuth`, posting to `/api/auth/dev-login`. Router handles popstate and link clicks without page reload; action buttons are buttons, links are anchors. Logout POSTs then shows login.
- [ ] **Step 3: Build dashboard and lists.** Dashboard shows article/page counts, recently updated entries, quick links. EntryList loads `/api/entries?kind=...`, supports search/title/status filter, empty state, New button. Show Draft, Published, and Draft changes badges based on API. No "published" label for draft-only items. Loading/error states visible.
- [ ] **Step 4: Build the editor.** Load `/api/entries/:kind/:id` for edits; new uses empty validated defaults + user-entered slug. Fields grouped: Content (title, description, topic, tags, author, dates, Markdown body), SEO (title/description/canonical/noindex), Media (image URL/alt/featured). Slug input only for new; when editing an existing entry display read-only with explanation; guard 3–100 char title and description helper counts, inline errors. Markdown toolbar (heading, bold, link, bullet list) inserts at cursor; Preview toggle uses sanitised renderer and images with safe URLs. Save draft (`PUT /api/drafts/...`) keeps published version untouched; Publish (`POST /api/publish`) shows confirmation summary and handles 401/409/422/network; Discard draft (`DELETE`) confirms. Dirty-state warning via `beforeunload`; disable double-submit. 409 conflict message explains another version exists and keeps draft.
- [ ] **Step 5: Implement admin markdown security tests.** Test sanitised preview strips `<script>`, event handler attrs, `javascript:` links, and raw iframes while preserving headings/tables/links. Test `ApiError` field extraction. Run tests and Vite typecheck/build.
- [ ] **Step 6: Commit.** `feat(admin): add authenticated entry lists and editor`.

### Task 9: Admin media, menus, redirects, settings and local fixture verification

**Files:**
- Create: `apps/admin/src/pages/{MediaLibrary,MenuEditor,RedirectEditor,Settings}.tsx`, `apps/admin/src/lib/forms.ts`
- Modify: `apps/admin/src/app.tsx`, `src/styles.css`, `vite.config.ts`
- Modify: `apps/admin/src/pages/EntryEditor.tsx` for media picker integration; `services/cms-api` fixture wiring if needed by tests

**Interfaces:**
- Consumes: API routes from Task 7, fields/components from Task 8.
- Produces: owner pages for uploads (multipart with alt), copyable media URLs, menu/footer editor, redirect editor, read-only connection settings; local end-to-end fixture verification.

- [ ] **Step 1: Build media library.** File input accepted image types, required alt text; upload via FormData `POST /api/media`; grid/list with thumbnails and src text, copy URL button with confirmation, error handling for too-large/bad type. Add “use as article image” return path if simple; otherwise copy URL and editor accepts it.
- [ ] **Step 2: Build menu and redirect editors.** Load `/api/menus` and `/api/redirects`; edit primary/footer item label/href with add, remove, move up/down; redirect rows from/to/status with add/remove; client-side validation via shared schemas plus server errors; explicit Save with success/error; warn on unsaved changes/disable double-submit.
- [ ] **Step 3: Add settings screen.** Display repo, branch, media base, environment and connection/config state from `/api/health`/`/api/settings`; no secrets; explain where to configure missing values. No fake editable credentials.
- [ ] **Step 4: Configure local fixture mode and run end-to-end browser check.** Build admin; run `wrangler dev --local --port 8787` with `.dev.vars` generated locally (ignored) containing `ENVIRONMENT=development`, `DEV_AUTH=true`, `CONTENT_BACKEND=fixture`, dummy `SESSION_SECRET` and local media settings. In headless Chrome: open `/login`, choose local preview; see entries; edit seeded article title; save draft; reload and verify draft persists (D1 local); trigger publish; verify status published and draft removed; trigger a validation error and confirm previous draft remains; upload a small PNG and see it in media; save a menu edit; save a redirect. Capture console/network errors. D1/R2 local data should persist under `.wrangler` (ignored). Note that fixture commits reset on Worker restart by design.
- [ ] **Step 5: Commit.** `feat(admin): add media, navigation and redirect management`.

### Task 10: Deployment guide, pre-launch checklist, README, and final verification

**Files:**
- Create: `docs/deployment.md`, `docs/prelaunch-checklist.md`, `docs/research/2026-12-25-uk-validation.md`
- Modify: `README.md`, root `package.json` scripts if needed
- Create/finish: `.github/workflows` only if needed (prefer Workers Builds documented rather than redundant CI)

**Interfaces:**
- Consumes: all prior tasks.
- Produces: reproducible owner instructions, honest project status, public-source validation notes, final pass evidence.

- [ ] **Step 1: Write `docs/deployment.md`.** Exact sequence for: Cloudflare account/zone after domain purchase; create D1 (`wrangler d1 create`), apply migration locally/remotely, create R2 bucket, set public custom domain `media.voltpath.co.uk`, create GitHub App with minimal Contents R/W + Metadata read, callback URL, install on repo only, secrets via `wrangler secret put` (names listed, values never exemplified as real); Workers Builds for public site (`apps/web`, build `npm ci && npm run build -w @voltpath/web`, deploy static assets) and for CMS (`services/cms-api` with admin build first, deploy); bind custom domains `voltpath.co.uk` and `admin.voltpath.co.uk`; configure `PUBLIC_SITE_URL` and `PUBLIC_MEDIA_URL`; verify OAuth callback; update trust pages and owner checklist before removing noindex/pre-launch notice; rollback via Git revert and Cloudflare deployment history. Note domain is not yet purchased; do not invent account IDs. Include local quick-start commands.
- [ ] **Step 2: Write `docs/prelaunch-checklist.md`.** Legal entity/controller identity, working contact email or form, governing law/jurisdiction, privacy/terms review, editorial/AI disclosure approval, domain/DNS, GitHub App and Cloudflare secrets, production smoke checks, Search Console verification, removal of pre-launch notices, affiliate program approval/payout jurisdiction. Clearly separate “ready in code” from “owner must provide”.
- [ ] **Step 3: Write the validation note.** Summarise preliminary public-source findings from the two PDFs and initial live search: demand hypotheses for UK home batteries/backup/solar, observed example affiliate programmes (EcoFlow/Jackery/Glow Green via Awin/merchant pages, subject to approval and terms) with URLs, availability/payout caveats, and a concrete checklist for 100–200 query validation and 2–3 partner applications. Explicitly say it is preliminary, not a paid-keyword forecast.
- [ ] **Step 4: Rewrite README accurately.** Project positioning (UK-first home energy), actual stack (Astro, Workers Static Assets, CMS Worker, GitHub/D1/R2), current delivered scope/status, local setup commands, docs links, domain pending, content/editorial principles. Remove outdated Cloudflare Pages/wind/EV claims.
- [ ] **Step 5: Run full verification.** Fresh `npm ci` (or clean install if lockfile present), `npm test`, `npm run check`, `npm run build`, Worker dry-run build, public Playwright suite, admin local E2E; inspect git status for only intended files/secrets; grep for accidentally committed tokens/passwords/private keys; confirm no placeholder like `TODO` in public legal copy other than explicit pre-launch text. Test 404/sitemap/robots/RSS content and key calculator results. Run a final independent code-review subagent on the diff and address material findings.
- [ ] **Step 6: Commit and hand over.** Commit `docs: add deployment guide and launch checklist`; report exact local commands/results, what is complete, what remains owner-only (Cloudflare account/deploy, GitHub App install, domain/DNS, legal details, paid niche validation), and do not claim production is live.

## Self-review notes

- **Spec coverage:** public static site, six guides, topics, tools, trust pages, SEO/RSS/sitemap/redirects, three calculators, own admin/auth/content/media/menus/redirects/publishing, dev-only fixtures, deployment docs and owner checklist are mapped to Tasks 1–10. The dynamic visual editor, scheduled publishing, branch preview, affiliate programs/ads/analytics/email capture and actual production deployment are explicitly non-goals for this delivery.
- **Type consistency:** shared names (`articleFrontmatterSchema`, `pageFrontmatterSchema`, `TOPICS`, `serializeEntry`, `parseEntry`) are reused in Tasks 1, 2, 7 and 8. API paths and kinds are fixed in the spec and reused in Tasks 6–9. `CalculationResult<T>` and `.ok` discriminated union are used by Task 4 tests and UI.
- **Review focus coverage:** Markdown sanitisation (Tasks 2, 4, 8), invalid calculator inputs (Task 4), publish ordering/failure (Task 7), auth/dev flags/origin (Task 6), slug traversal/dates (Tasks 1, 7). Mobile overflow/console errors covered in Tasks 5 and 9.
- **No unbounded items:** no “handle edge cases” steps; edge cases are named in tests. External account provisioning is documented, not simulated as success.
