# VoltPath

**VoltPath** is an independent, UK-first home energy guide and calculator site: solar, battery storage, backup power and electricity efficiency, explained with visible assumptions.

The public site is static. The editing engine is our own small Git-based publishing system, not WordPress and not a plugin marketplace.

> **Pre-launch.** The code and local verification are complete. The domain `voltpath.co.uk` is not yet connected, and the owner's legal/contact details must replace the explicit pre-launch notices before opening to the public. See [the pre-launch checklist](docs/prelaunch-checklist.md).

## What is in this repository

- **Public website** — Astro static output with seven starter guides, four topic hubs, three working calculators, trust pages, RSS, sitemap and 404.
- **Own CMS Worker** — GitHub App login, signed owner sessions, typed content API, D1 drafts, R2 media, navigation and redirects.
- **Admin SPA** — login/dashboard, article & page lists, Markdown editor with sanitised preview, draft/publish/discard, media library, navigation and redirect editors.
- **Tests** — Vitest unit/API tests, Playwright public browser smoke suite, and a locally verified admin browser flow.
- **Docs** — [architecture/design](docs/superpowers/specs/2026-12-25-voltpath-design.md), [implementation plan](docs/superpowers/plans/2026-12-25-voltpath-mvp.md), [deployment](docs/deployment.md), [pre-launch checklist](docs/prelaunch-checklist.md) and [preliminary niche validation](docs/research/2026-12-25-uk-validation.md).

## Architecture

```text
GitHub main ──► Workers Builds ──► voltpath-web (static assets) ──► voltpath.co.uk
     ▲
     │ commit on publish
admin.voltpath.co.uk ──► voltpath-cms Worker
  (admin SPA)             ├─ GitHub App auth / content commits
                          ├─ D1: drafts + media metadata
                          └─ R2: uploaded images ──► media.voltpath.co.uk
```

- **Frontend:** Astro static output, minimal JavaScript, self-hosted fonts. Markdown is rendered at build time through sanitising rehype settings. Calculators use small TypeScript modules with no network calls.
- **Hosting:** Cloudflare Workers Static Assets + Workers Builds. Static asset requests do not invoke the CMS Worker.
- **Content source of truth:** Markdown + frontmatter in `apps/web/src/content/` and JSON in `apps/web/src/data/`. The file basename is the slug.
- **Drafts:** D1 (`drafts` table); editing a published entry never changes the live version until you press Publish.
- **Media:** R2 bucket with a `media.voltpath.co.uk` custom domain in production.
- **Publishing:** validated Markdown is committed to `main`; a successful commit is followed by draft cleanup. A conflict leaves the draft intact and asks for a reload.

## Local setup

Requires **Node 24+** and npm.

```powershell
npm ci
npm test
npm run check
npm run build
```

### Public site

```powershell
npm run dev:web        # http://localhost:4321
# or serve the built output
npm run preview --workspace @voltpath/web
```

### Own admin locally

```powershell
npm run dev:admin      # builds admin, then serves http://127.0.0.1:8787/
```

Open `http://127.0.0.1:8787/` and choose **Enter local preview**. No GitHub or Cloudflare credentials are needed. This local preview uses fixture content, the real admin SPA/Hono API plus D1 draft/media store classes over Node SQLite, and an in-memory R2 stand-in. Fixture content, drafts and media reset when the preview process restarts.

Production deployment uses real Cloudflare D1/R2 and GitHub App secrets. Follow [docs/deployment.md](docs/deployment.md).

### Browser tests

```powershell
npm run test:e2e       # Playwright public suite (builds + previews the site)
```

The admin browser flow was also exercised end-to-end against the local preview: login → seeded article draft → reload persistence → invalid-save protection → publish → new article publish → image upload → menu/redirect saves → settings.

## Common commands

| Command | What it does |
| --- | --- |
| `npm test` | All Vitest tests. |
| `npm run check` | Type/check passes across content model, Astro site, admin and CMS Worker. |
| `npm run build` | Build public Astro site and admin SPA. |
| `npm run test:e2e` | Public Playwright/Chrome smoke tests. |
| `npm run dev:web` | Astro dev server. |
| `npm run dev:admin` | Build admin and run local fixture preview. |
| `npm run generate:og --workspace @voltpath/web` | Regenerate the default 1200×630 social card. |

Useful deployment dry-runs:

```powershell
npx wrangler deploy --dry-run --config apps/web/wrangler.jsonc --outdir .superpowers/wrangler-web-dist
# from services/cms-api (after building the admin):
npx wrangler deploy --dry-run --outdir dist
```

## Content and editorial rules

- Everything public is in **UK English**. We publish useful starter material rather than an enormous thin-content library.
- Trust pages are **pre-launch**: they state only what is true now (no analytics, ads, accounts or active affiliate links) and explicitly note what the owner must supply before launch.
- No invented author qualifications, tests, statistics, ratings or partner relationships. `VoltPath Editorial` is a transparent team identity.
- Calculator results are estimates. Inputs and formulas stay visible; no changing tariffs are hard-coded.
- Markdown cannot save `<script>`/`<iframe>` content, and rendered HTML is sanitised again in Astro and in the admin preview.
- Adding an affiliate link requires a programme approval and the `AffiliateLink` component with visible disclosure and `rel="sponsored nofollow noopener"`. No partner is active at launch.
- Adding tracked analytics or ad scripts requires a privacy/cookie decision and, where needed, consent **before** the script loads. None are included now.

## Repository layout

```text
apps/
  web/                 Astro site (pages, content collections, calculators, public tests)
  admin/               Preact + Vite admin SPA
services/
  cms-api/             Cloudflare Worker API, D1/R2 adapters, local preview server
packages/
  content-model/       Shared Zod schemas, frontmatter parser/serializer, topics/paths
docs/
  deployment.md        Owner deployment guide
  prelaunch-checklist.md
  research/            Public-source niche validation notes
  superpowers/         Design and implementation-plan history
```

## Current status and owner actions

**Done in code and locally verified:** public site, content, calculators, API, auth, storage adapters, admin, tests, deployment configuration, dry-run bundles.

**Pending owner actions (external):** buy/connect `voltpath.co.uk` on Cloudflare; create D1/R2/Workers resources; create and install the GitHub App; set Worker secrets; connect Workers Builds; complete legal/contact details and pre-launch review; run paid keyword validation and apply for partner programmes. These steps are detailed in [docs/deployment.md](docs/deployment.md) and [docs/prelaunch-checklist.md](docs/prelaunch-checklist.md).

## License

Content and code licensing are not yet finalised; add them before accepting third-party contributions or republishing content.
