# Electric Porcelain Visual Redesign Implementation Plan

> **For agentic workers:** Execute task by task; check each box. This work starts from `checkpoint/mvp-pre-visual` (9d63d55) on branch `design/electric-porcelain`.

**Goal:** Apply the approved “Electric Porcelain” visual system to the production public website without changing its content contracts, publishing engine, URLs, or search semantics.

**Architecture:** Astro static public site; new design tokens and typography in the existing global stylesheet, rebuilt public components, small self-hosted motion scripts (header condense + hero medallion loader + ambient veil), optimised local video/poster asset. No new runtime frameworks, no CDN, no third-party requests. Admin unchanged.

**Tech Stack:** Astro 7, CSS custom properties / grid / animations, TypeScript, Fontsource (Bodoni Moda + Manrope), FFmpeg (asset build only), Playwright/Chrome, existing Vitest suite.

**Spec:** `docs/superpowers/specs/2026-12-25-electric-porcelain-design.md`

## Global Constraints

- Do not modify content facts, calculator logic, forms, API contracts, URLs, or canonical/JSON-LD semantics.
- Keep `VoltPath` as one CamelCase brand word; no pictorial mark in header/footer.
- Selected clip is clip 01 only. Clip 02/others are not shipped. Raw `images/` clips stay untracked/ignored.
- No video autoplay on viewports below 760 px or under `prefers-reduced-motion`; mobile shows poster; ambient lightning is off under reduced motion.
- All assets self-hosted; no external font/CSS/JS/image requests. No GIF.
- Preserve pre-launch notices and affiliate disclosure. No active affiliate links, ads or analytics.
- Checkpoint tag and `feature/voltpath-mvp` must stay untouched.

## Review Focus

- **Motion vs. content:** hero text must be fully opaque under reduced motion; header palette contrast must stay accessible in both top and condensed states; wordmark remains accessible real text (second layer aria-hidden); no flashing/continuous heavy rAF.
- **Asset/performance hygiene:** video not requested on mobile/reduced-motion; video paused off-screen/hidden; ambient canvas does not spin forever; compressed assets measured; no raw clip committed; fonts do not trigger third-party requests.
- **Behaviour preservation:** calculators still compute/validate/reset; navigation/menus still come from `menus.json`; internal links resolve; article layout, topics, RSS, sitemap and trust content unchanged; 404 status preserved.
- **Responsive layout:** no overflow at 360, 390, 768, 1024, 1440 for home, article, calculator and trust pages; condense header works with sticky positioning and mobile `<details>` menu.

## Tasks

### Task 1 — Motion and brand assets

**Files:** `apps/web/package.json`, `package-lock.json`, `apps/web/public/media/*`, `apps/web/public/favicon.svg`, `apps/web/public/og-default.png`, `apps/web/scripts/generate-og.mjs`, `apps/web/src/data/site.ts`, `apps/web/src/components/Seo.astro`.

- [x] Install `@fontsource-variable/bodoni-moda@6.0.0` in `apps/web`; remove `@fontsource-variable/newsreader` from the web package.
- [x] Use FFmpeg: crop source clip 01 to square around the mark, trim the opening mark-only segment (~2.8 s), encode H.264 MP4 (no audio, yuv420p, faststart) at 400–480 px and a WebP poster at ~1.8 s. Record actual sizes; reject if clip > ~350 KB or poster unreadable.
- [x] Replace `apps/web/public/favicon.svg` with a simple gold vector bolt on deep navy (no neon/raster).
- [x] Rewrite `scripts/generate-og.mjs` for the new navy/cobalt/gold editorial card (1200×630) and regenerate `og-default.png`; verify dimensions and visual.
- [x] Update `theme-color` in `Seo.astro` to `#041134`; update ad copy in `site.ts` only if needed.

### Task 2 — Layout, header, footer and motion runtime

**Files:** `apps/web/src/layouts/BaseLayout.astro`, `apps/web/src/components/SiteHeader.astro`, `SiteFooter.astro`, `apps/web/src/scripts/{header,ambient,hero-motion}.ts`, new `apps/web/src/styles/global.css` foundation.

- [x] BaseLayout: import Bodoni Moda normal + italic and Manrope; add fixed `<canvas id="electric-veil" aria-hidden="true">` behind content and load the global ambient script; add `<html class="is-loaded">` for CSS motion; keep SEO props and skip link.
- [x] SiteHeader: wordmark-only link (two stacked text layers for crossfade, second `aria-hidden`), desktop nav from `menus.primary`, existing `<details>` mobile menu; no image/Logo. Add small header script toggling `.is-condensed` after ~48 px scroll (passive; no state assertions relying on JS for menu).
- [x] SiteFooter: navy footer with wordmark-only brand, three columns from `menus.footer` slices (Explore / Library / The project), fine orbit lines, no image/logos; preserve year and disclaimer.
- [x] `ambient.ts`: fixed-canvas low-alpha electric filaments every 10.5–18 s lasting ~1 s; no continuous rAF outside events; clears on hidden; off when reduced-motion; no error if 2D context unavailable. Mirror the reviewed concept algorithm.
- [x] `hero-motion.ts`: only attach the video source on pages with `[data-brand-film]` when `min-width:760px` and not reduced motion; play while visible, pause off-screen/hidden; poster-only otherwise.
- [x] CSS foundation: palette tokens, Bodoni/Manrope tokens, reset, focus-visible, link/button/utility classes, header top + condensed states, mobile menu panel, footer, ambient canvas positioning, reduced-motion overrides, page-shell decorative arcs.

### Task 3 — Homepage rebuild

**Files:** `apps/web/src/pages/index.astro`, `apps/web/src/components/{ToolCard,EssayCard,BrandMedallion}.astro`, CSS additions.

- [x] Rebuild hero with approved copy and real links (`/tools/`, `/guides/`): eyebrow, two-line H1 with gold italic “considered.”, lede, actions, assurances; dark instrument card with medallion video (`poster`, `data-src`, no `autoplay`, `preload=none`) and explicit illustrative readout.
- [x] Build “Luxury is clarity.” method section using four principles and real anchors; fine gold rules.
- [x] Build Instruments section from `TOOLS`: light glass cards with index, tag, line icon, title, description, working calculator links; add slim topic rail linking the four real topic hubs.
- [x] Build Journal section from real published entries (featured first, 3): dark cards with CSS abstract covers per topic, real dates/topics/reading times, article links. No invented facts.
- [x] Build Invitation band with links to `/tools/` and `/guides/`, orbit rings; honour pre-launch/independent messaging.
- [x] Add responsive CSS; check no desktop title overflow and good mobile wrap; ensure home has one H1 and no stale old classes.

### Task 4 — Inner-page visual system

**Files:** `apps/web/src/styles/global.css` inner blocks, `ArticleCard.astro`, `ArticleLayout.astro`, `TopicHub.astro`, `TrustPage.astro`, `Callout.astro`, `AffiliateLink.astro`, `NumberField.astro`, calculator components (class/markup tweaks if needed), `pages/tools/*`, `pages/guides/index.astro`, `pages/authors/[slug].astro`, `pages/404.astro`, `Breadcrumbs.astro`.

- [x] ArticleCard: light glass card with topic accent, index/gold hairline, meta, serif title, description, arrow link; support real images if present (alt preserved) and CSS fallback. Grid 3 cols → 2/1 responsive.
- [x] ArticleLayout: porcelain header, Bodoni H1, micro meta, breadcrumb styling; sticky aside gold-topped; readable `.prose` typography (Bodoni h2/h3, Manrope body, cobalt links, gold blockquotes, table/code styles, callouts).
- [x] TopicHub / guides index / author: same page-intro style, max widths, topic accent rule, cards; preserve getStaticPaths/data. Recolour topic accents to new palette.
- [x] Trust pages + 404: readable prose, updated buttons/classes; preserve pre-launch notices and status. No copy claims changed.
- [x] Tools index + calculator pages: glass calc card, navy result panel, gold labels/units, cobalt/gold actions, formula panels, next-link strip; keep all calculation hooks intact.
- [x] Breadcrumbs, callouts, affiliate reference, lists, empty states, skip link, print basics, reduced motion.
- [x] Remove unused old Logo/EnergyDiagram/SectionHeading/TopicCard usage or delete files if unreferenced; no dead imports.

### Task 5 — Verification, screenshots, docs

**Files:** Playwright tests in `apps/web/tests/`, `README.md`, design notes.

- [x] Run `npm test`, `npm run check`, `npm run build`; fix all failures.
- [x] Extend Playwright: wordmark-only header/footer (no img), header condensed after scroll, mobile video not loaded + poster, desktop video loads/plays (or visible poster if policy; assert src attached), reduced-motion disables video/animations, no horizontal overflow at 360/390/768/1024/1440 across home/article/calculator/trust, internal links resolve, existing calculator flows pass.
- [x] Capture final desktop/mobile screenshots (home full, hero, article, calculator, trust, 404) for visual QA; inspect contrast/spacing/overflow; fix.
- [x] Check client bundle/assets sizes and no third-party requests; record video/poster sizes and font loading.
- [x] Update README/design notes with new visual direction, asset trim/loading policy, how to regenerate OG. Do not claim deployment; domain pending; checkpoint tag remains.
- [x] Commit per logical task; final status report with decisions (clip 01, VoltPath one word, no wordmark icon), what changed, tests, remaining owner steps.
