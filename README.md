# VoltPath

**VoltPath** is an independent, UK-first home energy guide and calculator site: solar, battery storage, backup power and electricity efficiency, explained with visible assumptions.

The public site is static. The editing engine is our own small Git-based publishing system, not WordPress and not a plugin marketplace.

> **Pre-launch.** The code and local verification are complete. The domain `voltpath.co.uk` is not yet connected, and the owner's legal/contact details must replace the explicit pre-launch notices before opening to the public. See [the pre-launch checklist](docs/prelaunch-checklist.md).

## What is in this repository

- **Public website** — Astro static output with eight starter guides, four topic hubs, four working calculators plus the **Home Energy Studio** architecture planner, trust pages, RSS, sitemap and 404.
- **Visual system** — “Electric Porcelain”: porcelain-blue canvas, ink-navy chapters, electric cobalt and antique gold; Bodoni Moda + Manrope; a responsive wordmark-only header that condenses into a navy bar on scroll; a restrained hero film medallion and a rare ambient electric veil.
- **Own CMS Worker** — GitHub App login, signed owner sessions, typed content API, D1 drafts, R2 media, navigation and redirects.
- **Admin SPA** — login/dashboard, article & page lists, Markdown editor with sanitised preview, draft/publish/discard, media library, navigation and redirect editors.
- **Tests** — Vitest unit/API tests, Playwright public browser tests (smoke, tool flows, Studio, responsive/reduced-motion checks), and a locally verified admin browser flow.
- **Docs** — [architecture/design](docs/superpowers/specs/2026-12-25-voltpath-design.md), [implementation plan](docs/superpowers/plans/2026-12-25-voltpath-mvp.md), [Electric Porcelain design](docs/superpowers/specs/2026-12-25-electric-porcelain-design.md), [redesign plan](docs/superpowers/plans/2026-12-25-electric-porcelain-implementation.md), [Home Energy Studio design](docs/superpowers/specs/2026-12-26-home-energy-studio-design.md), [Studio plan](docs/superpowers/plans/2026-12-26-home-energy-studio-implementation.md), [UK partner research](docs/research/2026-12-26-uk-energy-partner-programmes.md), [deployment](docs/deployment.md), [pre-launch checklist](docs/prelaunch-checklist.md) and [preliminary niche validation](docs/research/2026-12-25-uk-validation.md).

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

- **Frontend:** Astro static output, minimal JavaScript, self-hosted fonts (Bodoni Moda and Manrope, Latin subsets by Fontsource). Markdown is rendered at build time through sanitising rehype settings. Calculators use small TypeScript modules with no network calls.
- **Hosting:** Cloudflare Workers Static Assets + Workers Builds. Static asset requests do not invoke the CMS Worker.
- **Content source of truth:** Markdown + frontmatter in `apps/web/src/content/` and JSON in `apps/web/src/data/`. The file basename is the slug.
- **Drafts:** D1 (`drafts` table); editing a published entry never changes the live version until you press Publish.
- **Media:** R2 bucket with a `media.voltpath.co.uk` custom domain in production.
- **Publishing:** validated Markdown is committed to `main`; a successful commit is followed by draft cleanup. A conflict leaves the draft intact and asks for a reload.

### Visual system and motion

Public pages use the **Electric Porcelain** design language: porcelain-blue light sections (`#F5F8FF` with `#D9E7FF` / `#C1D7FF` washes), deep ink-navy chapters (`#041134`), electric cobalt (`#002DFF`) for actions and antique metallic gold for hairlines and accent type. Headings use Bodoni Moda Variable; body, labels and controls use Manrope Variable. Tokens and shared homepage styles live in `apps/web/src/styles/global.css`; inner-page, calculator and prose styles live in `apps/web/src/styles/inner.css`; Studio and promo styles live in `apps/web/src/styles/studio.css`.

- **Brand wordmark:** `VoltPath` is one CamelCase word, rendered as real text. The header and footer have no pictorial icon. A CSS-only gold glint makes two short sweeps within each 15-second cycle. The favicon is a simplified gold bolt on navy.
- **Header:** transparent at the top of the page; after 48 px of scroll it becomes a slim deep-navy bar with the light wordmark left and the menu right. The mobile menu remains a semantic `<details>` disclosure. The script is `apps/web/src/scripts/header.ts`.
- **Hero film:** the selected mark loop is `apps/web/public/media/brand-film.mp4` (480 × 480, 2.83 s, H.264, 234 KB, no audio) with `brand-film-poster.webp` (19 KB). The source was the opening mark segment of user clip 01; raw clips are ignored in `images/`. Video is requested and played only at ≥760 px when `prefers-reduced-motion` is not set; mobile and reduced-motion visitors see the poster, and no video bytes are requested. See `apps/web/src/scripts/hero-motion.ts`.
- **Ambient veil:** a fixed, pointer-transparent canvas behind content paints one low-opacity blue filament event every 10.5–18 seconds for roughly one second, with the first event a little sooner after load. It is idle between events, clears when the tab is hidden, and stays off for reduced motion. See `apps/web/src/scripts/ambient.ts`.
- **Reduced motion:** every decorative animation and transition is explicitly disabled in `inner.css`; hero content is shown immediately. The editorial and calculator content remains fully usable.
- **Admin:** the internal admin SPA is intentionally not restyled in this pass.

The redesign specification and task plan are in [docs/superpowers/specs/2026-12-25-electric-porcelain-design.md](docs/superpowers/specs/2026-12-25-electric-porcelain-design.md) and [docs/superpowers/plans/2026-12-25-electric-porcelain-implementation.md](docs/superpowers/plans/2026-12-25-electric-porcelain-implementation.md). The visual exploration preview (ignored by Git while it is scratch work) is in `design-preview/`.

### Tools, Studio and the whole-home case

- **Solar panel count calculator** (`/tools/solar-panel-count-calculator/`) turns a target kWp, panel rating and module area into the nearest whole-panel count, actual array, roof area and a balanced indicative string split. Logic is in `apps/web/src/lib/solar-panels.ts`; the existing calculator client handles its form.
- **Home Energy Studio** (`/tools/home-energy-studio/`) combines array, storage and an optional whole-home heating lens into a generated architecture sketch, metric cards and five-phase plan. Everything runs in the browser. Libraries: `apps/web/src/lib/home-energy-studio.ts`; UI: `components/HomeEnergyStudio.astro`; client: `scripts/studio-client.ts`.
- **Whole-home heating lens:** uses annual gas ÷ boiler efficiency → heat delivered, then ÷ heat-pump SCoP → electricity; compares gas and heat-pump running cost on the user's tariffs. It excludes standing charges, capital cost, grants, hourly self-consumption, heat-loss design and hot-water changes and is labelled as a planning sketch, not a quote or electrical design.
- **Editorial:** [solar payback is not the whole story](/guides/solar-payback-heat-pump-whole-home-uk/) explains that gas is cheaper per kWh than electricity, while heat pumps can compete through efficiency; it sets out the wider whole-home costs and the seasonal limits of solar. The simple payback calculator now carries a visible electricity-only caveat and links to this essay.
- **Partner research:** [UK energy partner programme notes](docs/research/2026-12-26-uk-energy-partner-programmes.md) recommend a curated multi-brand model. No affiliate programme has been applied for or activated; the pre-launch affiliate disclosure remains accurate. Domain/deployment still pending.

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
| `npm run test:e2e` | Public Playwright/Chrome tests: smoke, metadata, links, calculators, plus the redesign checks for header condense, mobile/reduced-motion media policy and responsive overflow. |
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
