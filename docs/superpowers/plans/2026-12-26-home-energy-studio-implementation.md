# Home Energy Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a tested solar panel-count calculator and a distinctive, fully local Home Energy Studio that turns a brief into a whole-home architecture sketch and plan; publish an honest whole-home payback essay; record a sourced UK affiliate-partner recommendation.

**Architecture:** Pure calculation libraries in `apps/web/src/lib/` (Vitest), a shared `NumberField` primitive, one additional branch in the existing calculator client for panel-count, a dedicated `studio-client.ts` for the generated SVG/plan, and a new `.astro` page with data-driven SVG placeholders. A new essay adds editorial context. A research memo lives in `docs/research/`; no affiliate links go live.

**Tech Stack:** Astro 7, TypeScript, Vitest, Playwright Chrome, existing CSS tokens/components, plain SVG, no new runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-26-home-energy-studio-design.md`

## Global Constraints

- No deployment, push, domain purchase, Cloudflare resources, legal-identity invention or live affiliate link.
- The Studio is a planning sketch, not a quote, electrical design, DNO application or off-grid sizing tool. Label it clearly everywhere.
- No runtime AI/API/network calls; inputs stay in the browser; no storage of personal data.
- Default tariff and heat-pump assumptions are editable, labelled with date/source, and never presented as live prices.
- Do not state that gas is more expensive per kWh than electricity. Use the verified Ofgem/EST/Carbon Brief fact base: gas is cheaper per kWh, heat pumps move 3–4 units of heat per electricity unit; running costs can be similar and whole-home economics depend on capital cost/grants/standing charges/time of use.
- Keep the existing Electric Porcelain tokens/fonts and accessibility rules. Touch targets at least 40px on new controls.
- All new public internal links must resolve. Preserve pre-launch notices and existing content/calculators.

## Review Focus

- **Invalid inputs:** blank, zero, negative, oversized and non-numeric values show field errors and no stale-but-valid-looking new result; resetting returns to example values.
- **Boundaries/rounding:** fractional kWp rounds up to a whole panel; 13/14/24/25-panel string splits balance without losing panels; all panel math uses actual modules × rating, not target kWp.
- **Heating scope:** unchecked heating lens must not require or use gas inputs; checked lens must handle zero/blank/absurd rates and show negative delta as a saving, positive as extra cost; UI explicitly excludes standing charges and capital.
- **No-JS/print/mobile:** server-rendered example results/diagram exist; submit works; after a mobile submit the results are announced/focused; no horizontal overflow at 360–1440; diagram does not depend on network.
- **Content truth and links:** essay corrections and source links are accurate; new article appears in guides/topic/RSS; tools count and home links updated consistently.

---

### Task 1 — Pure calculation libraries + tests

**Files:** `apps/web/src/lib/solar-panels.ts`, `apps/web/src/lib/home-energy-studio.ts`, tests alongside.

- [ ] Write failing Vitest specs: `calculatePanelCount` rounds up, returns actual kWp/area/overshoot and balanced strings for 13, 14, 24, 25 panels; rejects blank/zero/too-large inputs. `planHomeEnergy` returns default-style panel+battery+generation results; heating calculation with clean inputs (10,000 kWh gas, 90% boiler, SCoP 3, 10p gas, 30p electricity, 10 kWh battery, 500 W) gives 9000 kWh heat, 3000 kWh electricity, −£100 delta; `electrifyHeating:false` ignores invalid heating inputs; invalid battery fields produce named errors; zero/negative yields error.
- [ ] Run `npx vitest run apps/web/src/lib/solar-panels.test.ts apps/web/src/lib/home-energy-studio.test.ts`; watch tests fail with module not found.
- [ ] Implement `solar-panels.ts`:
  - Types `PanelCountInput { targetKwp; panelPowerW; panelAreaM2 }`, `PanelCountOptions { maxPanelsPerString?: number }` default 12, `PanelCountOutput { panelCount; actualKwp; overshootKwp; roofAreaM2; strings: number[] }`.
  - `calculatePanelCount(input, options?) → CalculationResult<PanelCountOutput>`. Bounds: target >0 ≤500; rating 50–1,000 W; area 0.1–10 m²; `panelCount = Math.ceil(targetKwp*1000/panelPowerW - 1e-9)`; split balanced with max per string; round computations only at display.
- [ ] Implement `home-energy-studio.ts`:
  - `StudioInput { targetKwp; panelPowerW; panelAreaM2; yieldKwhPerKwp; batteryKwh; dodPct; efficiencyPct; loadW; electrifyHeating: boolean; annualGasKwh?: number; boilerEfficiencyPct?: number; heatPumpScop?: number; gasRatePence?: number; electricityRatePence?: number }`.
  - `StudioPlan { panels: PanelCountOutput; annualGenerationKwh: number; battery: RuntimeOutput; heating: HeatingPlan | null }`.
  - `HeatingPlan { usefulHeatKwh; heatPumpElectricityKwh; currentGasCostGbp; heatPumpElectricityCostGbp; annualDeltaGbp }` (positive delta = costs more than gas).
  - Validate yield 300–2,000; delegate battery to `calculateBatteryRuntime` mapping `capacityKwh` errors to `batteryKwh`; when heating enabled validate gas 0<≤100000, boiler 50–100, SCOP 1–6, rates 0–100; no heating validation when disabled. Use `calculatePanelCount`.
- [ ] Run both tests → PASS; run `npm test` → all green; commit.

### Task 2 — Solar panel count page

**Files:** `NumberField.astro` (add optional `idPrefix` default `calc`), `solar-panel-count-calculator.astro` (component), `pages/tools/solar-panel-count-calculator.astro`, `scripts/calculator-client.ts` (new `"panel-count"` branch), `data/tools.ts`, `ToolCard.astro`, styles, tests.

- [ ] Write failing Playwright test for `/tools/solar-panel-count-calculator/`: defaults produce 14 panels, actual 6.3 kWp, roof area 26.6 m² for 6 kWp/450 W/1.9 m²; blank target shows error; reset restores 6. Use the existing form patterns.
- [ ] Extend `NumberField` with `idPrefix` default; no change to existing pages. Add `calculatePanelCount` import and `"panel-count"` branch in calculator client producing primary panels + rows `actual`, `area`, `strings`. `formatStrings` e.g. “2 × 7” (if three lengths, join with " + "). Add tests for formatting if exported.
- [ ] Create calculator component with fields `targetKwp` (6), `panelPowerW` (450), `panelAreaM2` (1.9), result rows (actual capacity, roof area, indicative strings) and reset; integrate page with page-intro, a short explanatory `formula-panel` pair ("The arithmetic"; "Before you choose a panel count") and a `.studio-promo` link to the Studio.
- [ ] Add `TOOLS` entry number 04, path, name "Solar panel count calculator", shortName "Solar panel count", description and eyebrow "Desired kWp → panels"; update ToolCard icon branch for a module-grid glyph. Update CSS `.tool-grid` to handle 4 cards on desktop (e.g. 4 columns ≥1180, 2 below, 1 at ≤700). Update existing Playwright `.tool-card` count from 3 to 4.
- [ ] Run targeted then full public suite; commit.

### Task 3 — Home Energy Studio page + client

**Files:** `components/HomeEnergyStudio.astro`, `pages/tools/home-energy-studio.astro`, `scripts/studio-client.ts`, `components/StudioPromo.astro`, `pages/index.astro`, `pages/tools/index.astro`, styles, tests.

- [ ] Write failing Playwright test (before page/client): default Studio shows 14 panels, 6.3 kWp, 28? roof area (panelArea default 1.9 → 26.6), 6,300? annual generation at 6.3×950=5,985 kWh; battery 10.9 kWh usable and ~13.7 h at 800 W; heating summary for defaults; diagram contains live values. Changing targetKwp to 8 and submitting shows 18 panels, 8.1 kWp, SVG updated; unchecking heating and submitting hides heating output, makes gas fields disabled, does not error even if gas input is cleared; reset returns defaults; mobile submit scrolls/focuses result; no overflow at 360/390/1440.
- [ ] Create `HomeEnergyStudio.astro`: `<form data-studio-form>` with fieldsets and `NumberField idPrefix="studio"` numeric inputs + a checkbox `electrifyHeating` (checked) + heating fieldset; submit "Draw the system" + reset; toolbar "Print / save plan" button `type=button`; all examples defaults in DOM. Outputs container `data-studio-root` with SSR example values and `data-studio-result` focusable (`tabindex="-1"`), status text.
- [ ] Build the SVG architecture sketch in the component: nodes for PV array, battery, hybrid inverter, grid, home consumer unit, essential loads and optional heat pump; labels with `data-plan="…"` hooks; arrowed connectors. Accessible `role="img"` with title/desc updated by JS; clearly labelled planning sketch.
- [ ] Create `studio-client.ts`: read NumberField inputs plus checkbox; map errors to `[data-field]`/`[data-error-for]`; call `planHomeEnergy`; update text nodes, hide/show `[data-heating-only]` (incl. SVG group via hidden class), toggle heating fields disabled when checkbox off; status update; reset; print button; on mobile (`matchMedia("(max-width: 900px)")`) scroll result into view and focus after submit. No network/storage. Server-rendered example visible before JS.
- [ ] Add a StudioPromo feature component and include it on home and tools index with link `/tools/home-energy-studio/`; update home "Three free tools…" copy to "Four free tools… plus the Studio featured below". Update home tool count test and ensure 4 tool cards + Studio promo.
- [ ] Add CSS for studio layout, mini-form controls, navy board, SVG styling, metrics, plan lists, toolbar/print, responsive and print rules. Ensure focus-visible and no overflow.
- [ ] Run targeted then full suite; screenshots desktop/mobile; commit.

### Task 4 — Whole-home payback essay and solar page caveat

**Files:** `apps/web/src/content/articles/solar-payback-heat-pump-whole-home-uk.md`, `apps/web/src/pages/tools/solar-payback-calculator.astro`, maybe `.callout a` CSS.

- [ ] Write the article (UK English, ~1,400–2,000 words) with title/description/publishedAt 2026-12-26, topic solar, tags, no featured flag. Explain: non-negative correction about per-kWh gas vs electricity and heat-pump SCoP; worked example; capital/grants/standing charge; seasonal solar mismatch; what a whole-home model should include; how to use the Studio and simple calculator. Include sourced links (Ofgem, EST solar, EST heat pumps, gov.uk Warm Homes Plan annex, Carbon Brief, gov.uk BUS guidance) and source/accessed date list.
- [ ] Add a `.callout callout--note` on the solar payback page explaining it is electricity-only, linking to the essay and Studio. Add `.callout a` style. Verify article appears in guides/solar/RSS and existing canonical/JSON-LD tests.
- [ ] Update any tests for article count if present; run tests; commit.

### Task 5 — Partner research memo, docs, minor cleanups and final verification

**Files:** `docs/research/2026-12-26-uk-energy-partner-programmes.md`, README, `.gitignore`, `redesign.spec.ts` small test additions, plan checkboxes.

- [ ] Write the sourced partner memo with candidate table, exact findings/caveats, recommended curated multi-brand model, Impact search checklist and application-readiness blockers. No live links/affiliate changes.
- [ ] Add sticky-top assertion and off-screen video-pause assertion to redesign tests if practical; anchor `.gitignore` root paths; note remaining deferred minors in final.
- [ ] Update README with new tools/Studio/essay/research links and "no deployment yet" status. Update plan checkboxes.
- [ ] Run full `npm test`, `npm run check`, `npm run build`, `npm run test:e2e`. Capture final screenshots (home/tools/studio/panel/article desktop+mobile) and inspect. Check no third-party requests on Studio. Commit and provide final summary in Russian; no push/merge/deploy.
