# VoltPath pre-launch checklist

This is the owner-approval gate. The site is built and locally verified, but it is **pre-launch** until the items below are completed. Do not remove the visible pre-launch notices from the trust pages by simply deleting sentences: replace them with the real details, reviewed by a suitably qualified person for the owner's jurisdiction.

## Already implemented and verified locally

- [x] Static Astro site with homepage, four topic hubs, guide library, author page, tools index, 404, RSS, sitemap and robots file.
- [x] Seven starter guides in UK English with sources and explicitly hypothetical calculations.
- [x] Three working calculators: battery runtime, backup battery sizing, solar savings/payback — pure functions with unit tests.
- [x] Trust pages exist in pre-launch form and state only what is true today.
- [x] Own CMS Worker: GitHub App OAuth, allowlist, signed sessions, content reads/writes, D1 drafts, R2 media, menus and redirects.
- [x] Admin SPA: login, dashboard, entry lists, Markdown editor/SPA-safe preview, publish/draft/discard, media upload, navigation, redirects, settings.
- [x] Local browser verification of public pages and admin flows; Worker dry-run bundles succeed.

## Owner-only actions before launch

### 1. Domain, Cloudflare and delivery

- [ ] Buy/confirm `voltpath.co.uk` and have its zone active in Cloudflare.
- [ ] Replace the placeholder D1 `database_id` in `services/cms-api/wrangler.jsonc` and apply the migration remotely.
- [ ] Create the `voltpath-media` R2 bucket and connect `media.voltpath.co.uk`.
- [ ] Set all Worker secrets listed in [deployment.md](deployment.md); never commit them.
- [ ] Create and install the GitHub App on the single repository only, with Contents read/write; set App ID, installation ID, client ID/secret, private key.
- [ ] Deploy `voltpath-cms`; attach `admin.voltpath.co.uk`; confirm `/api/health` shows `devAuth:false`, `fixture:false`.
- [ ] Connect `voltpath-web` to Workers Builds (or deploy manually) with `PUBLIC_SITE_URL=https://voltpath.co.uk`; attach `voltpath.co.uk`.
- [ ] Decide whether `www.voltpath.co.uk` should redirect to the apex and configure that redirect.
- [ ] Confirm TLS certificates, HSTS/HTTPS, admin sign-in, publish → Git commit → rebuild → live page flow.
- [ ] Verify one real redirect after deployment: HTTP status and `Location` must match the rule; Workers Static Assets `_redirects` support must be confirmed on the live Worker (otherwise use Cloudflare Redirect Rules).
- [ ] Optionally rebuild admin with `VITE_PUBLIC_SITE_URL=https://voltpath.co.uk` to enable the “View site” topbar link.

### 2. Legal identity, policies and contact

These are unresolved by design: the repository must not invent a company, address, email, qualification or governing-law commitment.

- [ ] Decide the publishing legal structure and legal entity or individual. Get local/UK advice if trading through a company.
- [ ] Decide the data-controller identity and write it into the privacy statement.
- [ ] Provide a working direct contact method on the domain (for example a monitored email address or contact form) and test it. The current GitHub issue link is a temporary pre-launch channel only.
- [ ] Have the final Privacy Policy, Terms of Use and cookie position reviewed for the owner's location and target audiences (UK GDPR/PECR, consumer law and any other applicable rules).
- [ ] Insert the final governing-law and jurisdiction wording into the terms.
- [ ] Approve the editorial policy, AI-assistance disclosure and corrections process; make sure they describe the owner's actual process.
- [ ] Replace the pre-launch notices on About, Editorial Policy, Affiliate Disclosure, Privacy, Terms and Contact with approved final wording.
- [ ] Confirm the named editorial identity is accurate and not misleading; do not add professional credentials or testing claims unless true and evidenced.
- [ ] Confirm no testimonials, awards, statistics, reviews, ratings or affiliation claims have been invented by later edits.

### 3. Content and monetisation

- [ ] Read the seven starter guides against their sources before launch; record the check date. Pay particular attention to regulatory/technical details that could change.
- [ ] Verify all external source links still resolve and that the content's descriptions of Ofgem, MCS, GOV.UK and Electrical Safety First are accurate and current.
- [ ] Check all calculator default inputs are clearly labelled as examples; check formulas/assumptions remain visible.
- [ ] Review tone/accuracy of the example figures; they are intentionally hypothetical and must never look like live market rates.
- [ ] Before adding any affiliate link: confirm the programme approves the site and the owner's payout jurisdiction; check tracking/cookie terms, disclosure requirements, PPC/trademark rules and taxes.
- [ ] Use the `AffiliateLink.astro` component (visible disclosure and `rel="sponsored nofollow noopener"`) and follow the affiliate disclosure page. No partner is active at launch.
- [ ] Do not add ad networks until the performance, privacy/consent and disclosure impact has been assessed; no ad scripts are currently included.
- [ ] Run paid or reliable public keyword validation and verify unit economics before spending heavily on content. The accompanying research note is a starting point, not a paid-volume forecast.
- [ ] Plan a regular editorial review/update cadence and a correction workflow.

### 4. SEO, privacy and measurement

- [ ] Verify the domain in Google Search Console and submit `sitemap-index.xml`.
- [ ] Check that production pages are indexable (`meta robots = index, follow`), while admin, preview URLs and 404 remain `noindex` or unexposed.
- [ ] Decide whether to use privacy-friendly analytics. No analytics script is installed now. If you add GA4 or any marketing technology, update the privacy/cookie policy and add a consent mechanism where required before it loads.
- [ ] Check all canonical URLs use `https://voltpath.co.uk`, and that Workers preview URLs are not indexed.
- [ ] Run a real production Lighthouse/PageSpeed check after Cloudflare custom domain and real content images are in place.
- [ ] Delete or keep preview/test artifacts out of Git (they are ignored); do not upload unlicensed stock/equipment photos.

### 5. Final go/no-go

- [ ] Test the real production admin flow with a real Git commit and a Workers Build (not only fixtures).
- [ ] Test rollback of a real content commit on a non-critical page.
- [ ] Confirm R2 images displayed on the public site use the `media.voltpath.co.uk` URLs.
- [ ] Make and store an offline backup of any media and an export of the GitHub repository.
- [ ] Confirm the pre-launch notices have been intentionally replaced, not accidentally left as public legal text — or keep them and keep the site in preview mode.
- [ ] Decide the official launch date and who is responsible for responding to corrections and legal requests.

## Deliberate non-goals of this first release

Comments, visitor accounts, multi-author approvals, WYSIWYG blocks, scheduled publishing, branch visual previews, plugin/theme marketplaces, live affiliate/ads/analytics scripts, email capture and automated AI generation are not part of this delivery. They can be reconsidered after launch evidence.
