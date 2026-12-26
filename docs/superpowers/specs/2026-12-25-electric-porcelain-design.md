# VoltPath — Electric Porcelain redesign (approved direction)

**Date:** 2026-12-25
**Status:** Owner approved the “Electric Porcelain” direction and delegated the remaining visual choices. This document records how the approved concept is applied to the production site.
**Checkpoint before this work:** `feature/voltpath-mvp` at `9d63d55`, tag `checkpoint/mvp-pre-visual`.
**Exploration record:** `design-preview/README.md` (standalone concept and clip review; ignored by Git).

## Decisions

1. **Brand spelling stays `VoltPath`** — one CamelCase word, matching the domain, GitHub repository, README and existing identity. It is a brand name, not a descriptive phrase. No legal or naming reason requires “Volt Path”; typographic spacing and the capital P already separate the two ideas.
2. **No pictorial logo beside the wordmark in the header or footer.** A lone bespoke wordmark is more confident, crisp and British than a small raster icon beside it. The previous icon/seal is removed from both places. A simplified vector bolt/seal is kept only for the favicon and structured-data logo.
3. **Clip 01 remains the single motion asset.** `grok-video-572107…mp4` is restrained, keeps the mark legible and avoids the near-white flash that clip 02 contains. The owner’s preferred clip 02 is acknowledged; the final call is clip 01 because it better serves the quiet-luxury direction. Clip 01 will appear only in the hero medallion, never as a header/footer icon.
4. **Header:** at the top of the page the header is transparent on porcelain, with the ink wordmark and the menu on the right. On scroll it condenses into a slim deep-navy bar (`#041134`) with a light/gold-sheen wordmark on the left and a light menu on the right. No layout jump; the transition is smooth and still works with reduced motion.
5. **Footer:** deep navy, aligned with the clip’s background family, wordmark only, three link columns. No clip in the footer; the clip belongs to the hero medallion.
6. **Video policy:** the clip loads and plays only on viewports at least 760 CSS pixels wide and only when `prefers-reduced-motion` is not set. On mobile/tablet and reduced-motion it shows an optimised static poster; no video request is made. When allowed it pauses off-screen and in hidden tabs. The hero medallion is the only autoplaying motion on the site.
7. **Ambient electricity:** a tiny fixed `<canvas>` behind the content draws one subtle, low-opacity filament/branch event every 10.5–18 seconds, lasting about 1.1 seconds; the first event after load and the event after returning to a hidden tab may arrive a few seconds sooner. It is paused/hidden for `prefers-reduced-motion`, when the document is hidden, and uses no continuous animation loop outside an event. No flashes or high-contrast bolts behind body text.
8. **Wordmark animation:** the wordmark is real HTML text (accessible, selectable, no raster). A narrow metallic-gold glint makes two short sweeps within each 15-second cycle, starting just after load. The effect is CSS-only, pauses under reduced motion, and is never a GIF.
9. **Typography:** display/headings = **Bodoni Moda Variable** with italic; UI/body/numbers = **Manrope Variable**. Fontsource packages, self-hosted; remove Newsreader. Latin files are the only subsets an English page loads.
10. **Palette / proportions:** porcelain canvas `#F5F8FF`, ice `#E4EEFF`, pale blue `#D9E7FF`, powder `#C1D7FF`; ink `#041134`/`#06183F`; cobalt `#002DFF` (hover `#0024D4`); antique metallic gold with **two ramps**: on light porcelain surfaces `#4F3211 → #6B4F23 → #886127 → #9A7132 → #A57B39` (every stop meets at least 3:1 for large display text on `#F5F8FF`; `#A57B39` also clears 3:1 on `#D9E7FF`), and on ink/navy sections the brighter `#8C682F → #C39D57 → #F3DDA5 → #FFF8DF` ramp. Small gold text uses dark-gold ink `#795C29`; muted light-surface text is `#4F5B77` so it clears 4.5:1 on the pale washes. Gradient-clipped words fall back to solid gold in print and to `CanvasText` in forced-colours modes. Rough area guide: 60–65% pale porcelain, 25–30% ink/navy, 5–7% cobalt, 2–3% gold. Gold is jewellery, not paint.
11. **Scope:** every public page is restyled with the same system: home, guides, topic hubs, article pages, calculators, tools index, trust pages, author page, 404. The admin SPA is internal and is not part of this visual pass. Public content, URLs, metadata, calculators, forms and publishing contracts do not change.

## Homepage composition

1. **Hero**: headline “Home energy, considered.” with italic gold “considered.”; supporting copy; primary cobalt CTA to `/tools/` and gold-hairline secondary link to `/guides/`; three assurance statements; dark instrument card containing the video medallion, orbit lines and an explicitly illustrative example readout (6.4 kWp / 13.5 kWh / 8 circuits). Nothing in the readout is live or a quote.
2. **The standard**: “Luxury is clarity.” plus four principles: begin with inputs, show the working, name the limits, stay independent.
3. **Instruments**: the three real calculators in light glass cards with numbered indices, line icons and cobalt arrows; plus a slim topic rail linking to the four real topic hubs so no navigation is lost.
4. **Journal**: full-width dark navy chapter; selected real articles (featured first) in dark editorial cards with CSS/SVG abstract covers (battery, bars, solar disc) instead of stock imagery. Use the real dates, topics and reading times.
5. **Invitation**: centred “Begin with a better question.” with links to tools and guides, surrounded by very fine orbit rings.
6. **Footer**: deep navy closing block; wordmark alone; link columns built from the existing `menus.footer` data.

## Inner-page adaptation

- **Article & guide cards** become light porcelain/glass cards with a fine gold top hairline, editorial serif titles, cobalt/gold index and topic accents, and remain data-driven from the same entries. No broken links or duplicate h1.
- **Article pages** keep the existing semantic structure. Header background porcelain with plenty of white space; Bodoni title; metadata in Manrope micro caps; sticky aside with gold rule; readable serif headings inside `.prose`; tables and code styling from the new palette. The TOC and JSON-LD remain intact.
- **Topic hubs / guides index / author** use the same page-intro pattern, breadcrumb styling and card grid with generous spacing. The four topic accent values are recalibrated to cobalt/ice/gold rather than the old orange/teal.
- **Calculators** keep all existing markup, names, ids, validation hooks and script behaviour. Visual layer: glass `calculator-card`, ink/navy `calculator-result`, gold numerals, cobalt primary button, gold-hairline focus rings. No changes to calculator logic. The formula panels and comparison links remain.
- **Trust pages** keep pre-launch notices and wording. Prose width and typography match article pages so legal content stays readable.
- **404** uses the same palette with a huge Bodoni 404 and clear links.
- **AffiliateLink / Callout** keep semantic markup and disclosure; colours adapt via tokens.

## Motion & accessibility

- CSS animations: wordmark sheen (15 s loop, first sweep after ~0.4 s), slow orbit rotation (80 s), tiny star twinkle, hero entrance. `prefers-reduced-motion` removes animation/transition and exposes content immediately.
- JS: header condense (scroll listener, passive), mobile menu stays HTML `<details>`, hero video load/play/pause, ambient canvas. All listeners passive; no libraries added.
- Video has a poster, no audio track, `playsinline`, `muted`, `loop`, `preload="none"` and `aria-hidden` because the brand text beside it carries the name. It is not announced as meaningful content.
- Contrast: ink on porcelain is high; pale/gold text is used only at large display sizes; micro gold text uses dark-gold ink. Focus-visible outline uses dark gold on light backgrounds and light gold on dark ones.
- No horizontal overflow down to 360 px. Touch targets at least ~40 px.

## Motion asset processing

- Source: `images/grok-video-572107…mp4` (480×640, 6.04 s, 24 fps).
- Take the mark-only opening ~2.8 s, crop to square around the mark, encode H.264 MP4 (`yuv420p`, no audio, faststart, CRF around 25–27, 400–480 px); also write a WebP poster around 1.8 s. Target ≤350 KB for the clip; report actual sizes. Keep source clips out of Git.
- If the compressed clip is still heavier, reduce dimensions moderately; never upload the raw 1.6 MB file as a permanent hero asset.
- The poster must be legible alone on mobile because it is the whole mobile experience.

## Engineering constraints and verification

- Work happens on a new branch from the checkpoint; tag `checkpoint/mvp-pre-visual` must remain untouched.
- Keep existing tests passing (90 unit tests and 9 public Playwright tests at the checkpoint). Add Playwright checks: no `img`/video mark inside header/footer; header condenses and gets `.is-condensed` on scroll; wordmark is present as text; desktop requests/plays the video; mobile does not request the video and shows poster; `prefers-reduced-motion` results in video not playing and no CSS animations active; no horizontal overflow at 360/390/768/1440; all existing internal links resolve.
- Update the default Open Graph image and favicon; theme-color becomes `#041134`. No change to canonical/sitemap/RSS semantics.
- The public build remains static, self-hosted assets only, no third-party requests. Video is the only substantial new asset and is conditionally loaded.
- README and design notes updated to describe the new visual system and asset pipeline; no production deployment implied (domain still pending).
