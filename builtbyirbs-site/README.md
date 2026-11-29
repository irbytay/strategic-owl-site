# BuiltByIrbs web

GitHub-ready source for `builtbyirbs.com`, extracted from the saved single-file Worker snapshot in this workspace on November 28, 2026.

## Structure

- `public/index.html` — public landing page content
- `public/styles.css` — site styles
- `public/site.js` — copyright year and latest-article loading
- `public/assets/` — existing brand and app artwork, extracted from the Worker
- `src/index.js` — dynamic routes only: `/ref/*`, `/api/articles`, `/api/referrals/dashboard`
- `wrangler.jsonc` — Cloudflare static assets plus selective Worker routing

The static homepage and images can be served directly from Cloudflare's asset network. Only referral and API requests run the Worker. The referral paths, Apple campaign parameters, Supabase event writes, and owner-only dashboard authorization are retained from the saved snapshot. The SwiftUI app's dashboard URL remains `https://builtbyirbs.com/api/referrals/dashboard`.

## Local preview

Open `public/index.html` in a browser to see the saved homepage layout, styles, and images. The live latest-articles feed and referral routes require the Worker and therefore need the development server.

## Local development

Install Node.js 20 or later, then run:

```sh
npm install
cp .dev.vars.example .dev.vars
# Put your real Supabase project URL and secret key in .dev.vars
npm run dev
```

Do not commit `.dev.vars`, your Supabase secret key, or a service-role key. The checked-in `.dev.vars.example` is a placeholder only. The Supabase publishable key in the Worker is intended to be public; the secret key must remain a Cloudflare secret.

## Before deploying

1. Compare `src/index.js` with the **currently deployed** Worker. The source used here is the earlier saved snapshot, because `/Users/irbs/cloudflareworker.js` was empty. Incorporate any newer live changes before cutover.
2. Verify that the Supabase tables, `referral_dashboard` RPC, owner user ID, and publishable key still match your live project.
3. Check every site link and claim in `public/index.html`, especially app availability, platform tags, membership prices, and contact details.
4. Deploy to a preview Worker and test `/`, all four App Store buttons, `/ref/mom`, `/ref/mom/go/<app-id>`, `/api/articles`, and authenticated `/api/referrals/dashboard`. Confirm visits and taps are recorded once each in Supabase.
5. Preserve the current `builtbyirbs.com` route until the preview has passed. Configure the production route/custom domain to use this project only after verifying it. Keep a copy of the old Worker for rollback.

To deploy after these checks, set Cloudflare secrets using Wrangler's interactive secret commands, then run `npm run deploy`. This project intentionally does **not** declare a production route in `wrangler.jsonc`, so `npm run deploy` alone will not cut over `builtbyirbs.com`.

## Why a small Worker remains

Static files can show the portfolio, but they cannot safely hold the Supabase secret or verify private dashboard tokens. Referral visits and App Store taps also need a server-side endpoint to record events and redirect with the correct campaign token. Keeping those routes in a small Worker preserves the existing tracking and owner dashboard while making the public site easier to edit in GitHub.


## Cloudflare Git deployment

For the strategic-owl-site repository, set the Worker Builds Root directory to `builtbyirbs-site`. The Worker name in `wrangler.jsonc` must match the Cloudflare Worker. A commit to `main` starts a new build after Git is connected.
