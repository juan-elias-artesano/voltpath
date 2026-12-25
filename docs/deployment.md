# Deploying VoltPath

This guide is for the owner. It covers the Cloudflare and GitHub App setup that cannot be done from the repository alone. The code, builds, and local browser flows are implemented and verified; **no production deployment, domain purchase, or GitHub App creation has been performed by the coding session**. `voltpath.co.uk` is expected to be purchased in the coming days.

## What runs where

| Piece | Cloudflare resource | Public address |
| --- | --- | --- |
| Static public website | Worker `voltpath-web` (static assets only) | `https://voltpath.co.uk` |
| Admin SPA + CMS API | Worker `voltpath-cms` | `https://admin.voltpath.co.uk` |
| Drafts and media metadata | D1 database `voltpath-cms` | no public address |
| Uploaded images | R2 bucket `voltpath-media` | `https://media.voltpath.co.uk` |

Public page views hit only static assets. D1, R2, and the CMS Worker are used only by the owner's admin and by images.

## Before you start

- Domain purchased. Put the `voltpath.co.uk` zone on Cloudflare (change nameservers at the registrar or transfer the zone) and wait until Cloudflare shows it as **Active**. All three hostnames must be on this zone.
- A Cloudflare account with Workers enabled. The free plan is sufficient for the expected admin use; usage limits and prices can change.
- The GitHub repository `juan-elias-artesano/voltpath` with permission to install a GitHub App and push to `main`.
- Node 24 and npm installed on your computer. Run `npm ci` at the repository root before local commands.
- Run `npx wrangler login` once. Wrangler is already a development dependency.

## 1. Create the D1 database and apply the migration

From `services/cms-api`:

```powershell
npx wrangler d1 create voltpath-cms
```

Copy the returned `database_id` into `services/cms-api/wrangler.jsonc`, replacing `00000000-0000-0000-0000-000000000000`. The database ID is not a secret, but every deployment should use the real ID. Keep the binding as `DB` and database name as `voltpath-cms`.

Apply the schema:

```powershell
npx wrangler d1 migrations apply voltpath-cms --remote
```

The migration creates only two tables: `drafts` and `media`. Published content is never stored in D1.

## 2. Create the R2 bucket and media domain

From `services/cms-api`:

```powershell
npx wrangler r2 bucket create voltpath-media
```

In the Cloudflare dashboard, open **R2 Object Storage → voltpath-media → Settings → Custom Domains** and attach `media.voltpath.co.uk`. Finish the DNS record it offers. The Worker configuration already has `PUBLIC_MEDIA_URL=https://media.voltpath.co.uk`; uploaded image URLs use this domain. Without this custom domain, uploads succeed into R2 but the returned URLs will not display.

## 3. Create and install the GitHub App

In GitHub: **Settings → Developer settings → GitHub Apps → New GitHub App**. Use:

- **GitHub App name:** `VoltPath CMS` (or another unused name).
- **Homepage URL:** `https://admin.voltpath.co.uk/`
- **Callback URL:** `https://admin.voltpath.co.uk/api/auth/callback`
- **Request user authorization (OAuth) during installation:** leave unchecked. The admin button starts the authorization flow.
- **Webhook:** inactive. This version does not use webhooks.
- **Repository permissions:** **Contents: Read and write**. Metadata read is added automatically. Do not grant Actions, Administration, Secrets, or other write permissions.
- **Where can this GitHub App be installed?** Only on this account.

Create the App, then:

1. Copy **App ID** and **Client ID**.
2. Generate a **client secret** and copy it once.
3. Generate a **private key**; a `.pem` file downloads. Do not commit it.
4. Click **Install App**, install it only on `juan-elias-artesano/voltpath`.
5. Open the installed App's settings. The number in the URL after `/installations/` is the **installation ID**.

The Worker accepts both PKCS#8 and PKCS#1 PEM private keys. When you store the PEM as a Worker secret, either paste it with newlines where the prompt permits that, or replace each newline with the two characters `\n`; the Worker converts literal `\n` sequences back to line breaks.

## 4. Set Worker secrets and variables

From `services/cms-api`, set each secret with `npx wrangler secret put NAME`. Values are read from stdin and are never shown in this repository.

Required secrets:

| Secret | Value |
| --- | --- |
| `SESSION_SECRET` | A long random value (at least 32 bytes of entropy). Changing it signs everyone out. |
| `GITHUB_APP_ID` | App ID from the GitHub App. |
| `GITHUB_INSTALLATION_ID` | Installation ID from the installed App. |
| `GITHUB_APP_PRIVATE_KEY` | The downloaded PEM private key. |
| `GITHUB_CLIENT_ID` | Client ID from the GitHub App. |
| `GITHUB_CLIENT_SECRET` | Client secret from the GitHub App. |

Optional:

- `ALLOWED_GITHUB_LOGIN`: the exact GitHub login permitted to sign in. If omitted, `GITHUB_OWNER` from the configuration is used. For this repository that is `juan-elias-artesano`.

Non-secret variables already in `services/cms-api/wrangler.jsonc`:

```text
ENVIRONMENT=production
GITHUB_OWNER=juan-elias-artesano
GITHUB_REPO=voltpath
GITHUB_BRANCH=main
PUBLIC_MEDIA_URL=https://media.voltpath.co.uk
```

Never add `DEV_AUTH` or `CONTENT_BACKEND=fixture` to production. The code also refuses dev login and fixtures whenever `ENVIRONMENT` is not `development`.

## 5. Build the admin and deploy the CMS Worker

The CMS Worker serves the built admin SPA as its static assets. Build it first:

```powershell
# from the repository root
npm ci
npm run build --workspace @voltpath/admin
```

Then deploy from `services/cms-api`:

```powershell
npx wrangler deploy
```

If desired, check the bundle without uploading first:

```powershell
npx wrangler deploy --dry-run --outdir dist
```

In Cloudflare **Workers & Pages → voltpath-cms → Settings → Domains & Routes**, add the custom domain `admin.voltpath.co.uk`. Wait for the certificate and DNS to become active, then open:

```text
https://admin.voltpath.co.uk/api/health
```

It should return JSON with `"ok": true`, the repository name, `"devAuth": false` and `"fixture": false`. This health route needs no login.

## 6. Deploy the public website

The public Worker is assets-only. Its Wrangler configuration is `apps/web/wrangler.jsonc`.

### Recommended: Workers Builds from GitHub

In **Workers & Pages → Create / Import a repository**, connect the VoltPath repository and create the Worker `voltpath-web`:

- **Production branch:** `main`
- **Root directory:** repository root (`/`)
- **Build command:** `npm ci && npm run build --workspace @voltpath/web`
- **Deploy command:** `npx wrangler deploy --config apps/web/wrangler.jsonc`
- **Build environment variables:** `PUBLIC_SITE_URL=https://voltpath.co.uk` (and optionally `ASTRO_TELEMETRY_DISABLED=1`). `PUBLIC_SITE_URL` must be present **at build time** because Astro writes canonical, RSS, sitemap and social URLs into the HTML.

After the first successful build, add the custom domain `voltpath.co.uk` to `voltpath-web`. If you also want `www.voltpath.co.uk`, redirect it to the canonical apex address with a Cloudflare Redirect Rule rather than serving two copies.

Every publish from the admin commits Markdown and settings to `main`. Workers Builds should build the new commit automatically; the public site remains static.

### Manual alternative

From the repository root in PowerShell:

```powershell
$env:PUBLIC_SITE_URL = "https://voltpath.co.uk"
npm run build --workspace @voltpath/web
npx wrangler deploy --config apps/web/wrangler.jsonc
```

Then attach the `voltpath.co.uk` custom domain to the new Worker in the dashboard.

### Optional admin link to the live site

The admin topbar shows “Public site: awaiting domain” until the admin is built with a public URL. To enable a “View site” link, set this before building the admin:

```powershell
$env:VITE_PUBLIC_SITE_URL = "https://voltpath.co.uk"
npm run build --workspace @voltpath/admin
```

This is a build-time setting only; there is no secret involved.

## 7. First production check

1. Open `https://admin.voltpath.co.uk/`; choose **Continue with GitHub** and sign in with the allowlisted account.
2. Confirm the dashboard shows `GitHub App connected` and `0` or the expected draft/media counts.
3. Open one published article, make a harmless wording change, save a draft, refresh — the draft should still be there and the public page should not have changed.
4. Publish. Check that a commit appears in `https://github.com/juan-elias-artesano/voltpath/commits/main`, then check the Workers Builds log for `voltpath-web`.
5. Load the public page and confirm the new text, canonical URL, page title and status 200.
6. Visit an unknown public URL and confirm it returns the custom 404 status, not a soft 200.
7. Visit `https://voltpath.co.uk/robots.txt` and `/sitemap-index.xml`; confirm they use the production domain.
8. Upload a small test image in admin, then open the returned `https://media.voltpath.co.uk/...` URL.
9. Sign out and confirm `/api/entries?kind=article` returns 401 without the session cookie.
10. Add one harmless redirect in admin, rebuild/deploy, and request its old path. Confirm the HTTP status (301/302/307/308) and `Location` header. If Workers Static Assets does not honour `_redirects` in the current plan, implement the rule with Cloudflare Redirect Rules instead and record the change before relying on redirects for old URLs.

## 8. Operations and rollback

- **Content history:** every publish is a normal Git commit. To undo a content change, revert that commit on `main`; Workers Builds will republish. The deleted draft is not the only copy because the published Markdown is in Git.
- **Failed publish or conflict:** the admin keeps the draft and asks you to reload. Pull the latest change or resolve the conflicting edit before publishing again.
- **Worker rollback:** use Cloudflare deployment history for `voltpath-cms` if a Worker deployment regresses.
- **Backups:** your source and content are in GitHub; download media you care about from R2 periodically. D1 holds drafts and media metadata that are not rebuilt from Git.
- **Secrets:** never commit `.dev.vars`, `.pem` files, or real values into `wrangler.jsonc`. Rotate the GitHub App key/client secret and `SESSION_SECRET` if exposure is suspected.
- **Costs:** the chosen resources are on free tiers at the time of implementation. Check Cloudflare's current pricing and limits before adding dynamic services or high-volume media.

## 9. Local development

```powershell
npm ci
npm test
npm run check
npm run build
```

Public website:

```powershell
npm run dev:web
# or after a build
npm run preview --workspace @voltpath/web
```

Admin with the local fixture backend:

```powershell
npm run dev:admin
# local HTTP at http://127.0.0.1:8787/
```

`npm run dev:admin` builds the admin and starts the Node preview server in `services/cms-api/scripts/local-server.ts`. It runs the real Hono app, D1 draft/media stores and media service over Node SQLite plus an in-memory R2 stand-in, with a fixture GitHub store. Click **Enter local preview**. Fixtures, drafts and media reset when that process restarts and are never committed to the public website.

On a computer where Wrangler's local `workerd` runtime starts normally, you can alternatively use `npm run dev:wrangler --workspace @voltpath/cms-api` after building the admin and creating a local `.dev.vars` from `.dev.vars.example`. The Node preview exists because the implementation sandbox could not start `workerd`; it does not replace the production bindings. The deploy dry-runs for both Workers succeed with the real configuration.

## 10. Before opening to the public

Work through [the pre-launch checklist](prelaunch-checklist.md). In particular, the legal/contact pages currently carry an explicit pre-launch notice. The owner must supply the publishing entity/data-controller details, a working direct contact on the domain and final legal wording before removing those notices and launching.
