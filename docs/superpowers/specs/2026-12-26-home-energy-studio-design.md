# VoltPath Studio, panel count and the whole-home case

**Date:** 2026-12-26
**Status:** Owner gave a broad brief (“do what you think is necessary”, domain not yet bought, no deployment). This is the design for the next public-site increment on branch `feature/home-energy-studio` (from completed redesign `1c7ee67`).
**No runtime AI service:** “Studio” is a deterministic, local, small-JavaScript planning tool, not an AI chat or a quote engine.

## Why

The four arithmetic instruments answer single questions. They do not show how the pieces fit together, and the simple solar-payback result can be mistaken for a whole-home return. The next increment should make VoltPath feel like a considered energy desk rather than a collection of forms:

1. A quick **Solar panel count calculator** — desired kWp → whole panels, actual array, roof area, indicative string split.
2. A flagship **Home Energy Studio** — one page that turns a short brief into a generated planning sketch: an architecture diagram, key derived numbers, a phased route and explicit limits.
3. A truthful **whole-home heating essay** — explaining what simple solar payback leaves out when gas heating and hot water are electrified, without repeating the common but incorrect claim that gas is more expensive per kWh than electricity.
4. A **partner research note** for the owner: one brand or several, which UK programmes are visibly open, and what remains to verify inside Impact/Awin/Sovrn.

## Non-goals / limits

- Not a quote, structural survey, electrical design, single-line wiring diagram, DNO application or substitution for an MCS installer / qualified electrician.
- Not an off-grid system sizing engine: battery autonomy through a British winter needs load/generation modelling far beyond a single-page sketch. The Studio assumes a grid connection.
- No AI-generated answers, no sending inputs to a server, no accounts, no saved personal data, no external requests.
- No live tariff feed. Defaults are editable and labelled with their date and source.
- No affiliate links, partner logos or product rankings go live in this increment. The pre-launch disclosure remains true.
- No Cloudflare deployment or domain setup until the owner buys the domain.

## Fact base and honest whole-home explanation

Desk research on 2026-12-26:

- Ofgem price-cap unit rates, Direct Debit averages (Great Britain): 1 Oct–31 Dec 2026 electricity 26.32p/kWh and gas 7.97p/kWh; 1 Jan–31 Mar 2027 32.69p/kWh and 10.96p/kWh. Electricity is roughly three times gas per kWh, not the reverse. Standing charges: electricity 54.83p/day, gas 29.68p/day in the Oct–Dec window. Source: Ofgem price-cap unit rates page.
- A gas boiler converts less than 1 kWh of heat from 1 kWh of gas. Government analysis assumes 84% boiler efficiency and heat-pump SCoP 2.8; Energy Saving Trust describes typical gas boiler efficiency around 85% and heat-pump SPF around 3.1. Modern field-monitoring data is higher (Heat Pump Monitor average SCoP around 3.9 according to Carbon Brief, Jan 2026), but performance depends on design and controls.
- At current standard tariffs, a heat pump can be similar to a new gas boiler to run; it can be cheaper with a smart tariff or an older boiler, and the upfront cost/eligibility for grants differs. The government Boiler Upgrade Scheme (England & Wales) lists £7,500 for an air-to-water heat pump in an on-gas-grid home; eligibility rules and off-gas uplifts change and must be checked.
- Solar generation is seasonal. A well-sized annual estimate does not mean the array covers winter heat demand, and without hourly matching/battery/smart tariff, exported summer surplus is not a one-for-one offset for winter heat-pump imports.
- Therefore: simple payback is a narrow electricity arithmetic, not “root wrong”, and a heat-pump conversion is not automatically cheaper per unit. Whole-home economics must include capital cost, grant eligibility, boiler replacement avoided, standing charges, hot water, emitter/insulation needs, tariffs and the time-shape of demand. Solar can improve the case when self-consumption is high; it does not by itself eliminate gas.

Sources to link from the essay: Ofgem price cap page; Energy Saving Trust solar panels guide (typical 4.5 kWp system, ~£7,600 average installation cost, updated 15 Dec 2026); Energy Saving Trust heat-pumps guide; gov.uk Warm Homes Plan technical annex; Carbon Brief heat-pump factcheck (30 Jan 2026); gov.uk Boiler Upgrade Scheme and installer guidance; MCS/installer guidance. No unverified “typical” figure is presented as a guarantee.

## The panel count calculator

- Path `/tools/solar-panel-count-calculator/`.
- Inputs: desired peak array size (kWp, default 6); panel rating (W, default 450); panel area (m², default 1.9). Validation: target >0 and ≤500 kWp; panel rating 50–1,000 W; panel area 0.1–10 m².
- Output: `panelCount = ceil(targetKwp * 1000 / panelPowerW)`; actual kWp = panels × rating /1000; roof area = panels × area; indicative balanced strings split with a maximum of 12 modules per string (only a sketch, not a string design); annual generation could be shown on the Studio, not required here.
- Uses the existing calculator visual system: light glass form, dark navy result panel, same validation/error/reset UX. No cookies/requests.

## The Home Energy Studio

- Path `/tools/home-energy-studio/`, also featured from home/tools with a Studio promo card, but not forced into the four-card instrument grid.
- Single page, two-column desktop (`studio-form` left, `studio-board` right in normal flow — it scrolls with the page and never floats over the form), single column mobile. On mobile, submit “Draw the system” scrolls/focuses the result.
- Sections:
  1. **Array brief**: target kWp, panel rating W, panel area m², expected annual yield kWh/kWp (default 950; hint says use installer/PVGIS/MCS figure; range 300–2,000).
  2. **Storage & essentials**: battery capacity kWh (13.5), usable depth % (90), round-trip efficiency % (90), essential average load W (800). Uses the same physics as the battery calculator; runtime is energy-only.
  3. **Whole-home lens**: checkbox `electrifyHeating` “I am considering replacing gas heating and hot water with a heat pump” (default on, clearly optional) and when checked: annual gas kWh (10,000), boiler efficiency % (85), heat-pump SCoP (3.0), gas rate p/kWh (7.97), electricity rate p/kWh (26.32). Defaults labelled as illustrative examples; rate hint cites Ofgem cap 1 Oct–31 Dec 2026 and tells the user to enter their own tariff.
- Submit updates all outputs and the SVG; reset restores the example; a “Print / save plan” button invokes the browser print dialog. No AI/service.
- Outputs: panel count, actual kWp, roof area, indicative strings, annual generation (kWh), usable AC battery energy, runtime at the average essential load, heat-pump electricity (kWh), gas cost vs heat-pump running cost and annual delta (if the heating lens is on).
- The whole-home arithmetic:
  - useful heat = annualGasKwh × boilerEfficiency% / 100
  - heat-pump electricity = useful heat ÷ SCoP
  - gas cost = annualGasKwh × gasRatePence /100
  - heat-pump running cost = heat-pump electricity × electricityRatePence /100
  - annual delta = heat-pump running cost − gas cost (negative = saving). Excludes standing charges, capital cost, grants, hot water changes, maintenance and smart tariffs. The essay supplies context; the UI labels the metric as illustrative.
- Architecture sketch: SVG diagram, accessible `<title>`/`<desc>`, dark ink/gold/ice style: PV array → hybrid inverter ↔ battery, grid ↔ home consumer unit, inverter → essential-loads backup changeover → essential circuits, home → heat pump node (hidden or muted when the heating lens is off). Values reflect inputs. Clear copy “Planning sketch, not an electrical design” and “Illustrative, not live”.
- **The plan** (static but linked to results): five phases — (1) gather the brief and reduce demand; (2) roof/site and heat-loss survey; (3) installer design, DNO/connection and protection; (4) installation and commissioning; (5) electrify heat/hot water if chosen and remove the boiler only after sign-off. Plus an explicit “what this sketch cannot decide” list (roof structure/fire setbacks, string voltage, inverter output/start-up surges, earthing/changeover, DNO approval, heat loss/emitters/hot water cylinder, gas removal, grant eligibility).
- Generated content runs entirely client-side; server-rendered page contains the example outputs so the page is useful without JS and for print; small script updates DOM/SVG via data attributes.
- New library files:
  - `src/lib/solar-panels.ts`: `calculatePanelCount(input, options?) → CalculationResult<PanelCountOutput>`.
  - `src/lib/home-energy-studio.ts`: `planHomeEnergy(input) → CalculationResult<StudioPlan>`; reuses panel count and battery runtime code.
  - `src/scripts/studio-client.ts`: reads form, validates, updates DOM; all user inputs are local.
- Default rates and heat-pump assumptions are editable; do not hide them in code-only constants.

## Whole-home essay

- New article `solar-payback-heat-pump-whole-home-uk.md`, topic `solar` (or energy-efficiency; chosen for cross-linking), published 2026-12-26, no featured flag (does not displace the three home-journal cards). Title around “Solar payback is not the whole story”.
- It explicitly corrects the claim that gas is many times more expensive than electricity; explains the per-kWh ratio, boiler efficiency vs SCoP, standing charge, grant, capital costs, seasonal mismatch and self-consumption. Uses a transparent worked example and links to primary sources. It connects to the Studio and the simple payback calculator.
- Add a visible callout on the solar payback page: the calculator is deliberately electricity-only and does not model gas/heat pumps; link to the essay.
- New article appears in guides, solar topic and RSS/sitemap automatically. Existing tests should still pass after counts change; check hard-coded list counts.

## Partner research (not yet live links)

- A `docs/research/2026-12-26-uk-energy-partner-programmes.md` memo: curated multi-brand model recommended; one exclusive brand would weaken editorial independence. Start with one or two high-fit partners after legal/domain readiness.
- Screening criteria and programme table with sources and what still needs direct confirmation. Important verified points: Octopus Energy Current Account is closed as of 26 Dec 2026 and requires UK-business registration for energy referrals; Octopus's separate affiliate listing on Sovrn covers solar/heat pumps/batteries but rates/cookie/eligibility must be checked inside the network; Octopus Trusted Partners is installer-only. Hometree has a public Awin affiliate page (up to 20%, apply via Awin) but the commission relates to home care plans / needs confirmation for installations. Glow Green (Awin) lists £300 PV, £250 heat pump, £50 battery; BOXT (Awin) has a public affiliate programme but solar/heat-pump commission terms need checking. Anker SOLIX public affiliate 5%, 30-day cookie (third-party listing says Impact); EcoFlow UK public affiliate up to 5%, content creators eligible; Jackery UK 6% Awin. Premium UK hardware brands myenergi/GivEnergy run installer/trade networks, not open publisher programs from what can be verified; Aira is a premium heat-pump brand with referral links, not a confirmed publisher affiliate. Good Energy's old affiliate page is gone. E.ON Next's Awin listing is about energy supply commission, not solar.
- Recommendation: start with a premium installer/energy partner (Octopus or Hometree/BOXT after confirmation) rather than a portable-power gadget brand; use Impact searches for EcoFlow/Anker SOLIX/Jackery as secondary backup-power opportunities. Require legal/contact identity, working domain and live content before applying. No affiliate placement goes live without a signed/approved program and disclosure.

## Verification

- Unit tests: panel count rounding/string splits/validation; Studio output with worked clean inputs; zero/invalid handling; heating lens off; battery reuse; default values.
- Playwright: new tool page panel count works and resets/errors; Studio renders example outputs, submit updates numbers and SVG, whole-home toggle hides/shows heating, reset restores, mobile no overflow and scroll/focus to result, `/tools/` and home link to both new tools. Existing 17 tests updated for the new tool count (now 4 instruments) remain green.
- Visual QA: screenshots of Studio desktop/mobile, panel calculator, new article, tools index. No horizontal overflow at 360/390/768/1024/1440. Check wording/labels and all internal links.
- Full `npm test`, `npm run check`, `npm run build`, `npm run test:e2e`.
- No deployment/push. Update README and docs. A fresh review may be done if time permits.
