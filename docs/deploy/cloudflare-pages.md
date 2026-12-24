# Deploy Plot on Cloudflare Pages

Plot is a static Vite single-page app with no server runtime in production. Hosting it on Cloudflare Pages gives you unlimited free bandwidth on the free plan and avoids Vercel Hobby's commercial-use restriction and shared 100-deploy/day cap across Walkthru, Plot, and Survey.

`vercel.json` stays untouched in this repo so the existing Vercel deployment keeps working until you point DNS to Cloudflare Pages.

## Cloudflare Pages project settings

Connect `IsaiahCalvo/Plot` in the Cloudflare dashboard under **Workers & Pages -> Create -> Pages -> Connect to Git** and pick the build that matches your target:

| Target | Build command | Build output directory |
| --- | --- | --- |
| Standard Vite SPA build | `npm run build` | `dist` |
| Hosted standalone web app (in-browser storage + sample schools, matching `vercel.json`) | `npm run site:build` | `dist-site` |

Set these project options:

- **Production branch:** `claude/gallant-brahmagupta-12ilw6`
- **Environment variable:** `NODE_VERSION` = `22` (matches `engines.node` in `package.json`)
- **Install command:** `npm ci` (Cloudflare's default when `package-lock.json` is present)

## Controlling build volume

Cloudflare Pages includes 500 builds per month on the free tier. Because `claude/gallant-brahmagupta-12ilw6` can take dozens of merges in a single day, disable automatic preview branch builds (or pause auto-deploys under **Settings -> Builds & deployments -> Branch deployments**) and trigger a production deploy on demand when you are ready to ship, matching the manual deploy policy in `docs/suite/plot-on-the-web.md`.

## Headers and SPA redirects

Vite automatically copies `public/_headers` and `public/_redirects` into both `dist/` (`npm run build`) and `dist-site/` (`npm run site:build`):

- **Security headers (`/*`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Immutable hashed assets (`/assets/*`):** `Cache-Control: public, max-age=31536000, immutable`.
- **Fresh entry point and seeds (`/`, `/index.html`, `/seed/*`):** `Cache-Control: no-cache` so browsers pick up new releases right away.
- **SPA fallback (`public/_redirects`):** `/* /index.html 200` (Cloudflare Pages always serves existing static files like `/assets/*` and `/seed/*` first).
- **Missing assets (`public/assets/404.html`):** Pages answers with the nearest `404.html` before the fallback, so a script from an older release gets a 404 with `Cache-Control: no-store`. Without it, the browser gets the app's page and keeps it under the script's name for a year. Never add a `404.html` at the top level: it would turn `/teams` into a 404.
- **Wrong addresses (`public/not-found.html`):** `site-load-boot.js` sends any address Plot doesn't answer there. A new address goes in its list first.

## Local check before deploying

```bash
npm run build
ls -la dist/_headers dist/_redirects
```

For the hosted standalone web build:

```bash
npm run site:build
ls -la dist-site/_headers dist-site/_redirects
```

## Moving to plot.kalvoe.com

Plot's new home is `https://plot.kalvoe.com`, and only that address. Saved jobs
live in the browser and belong to the address they were saved at, so one new
home means people move their jobs once.

Set this on the Pages project (Production) before the first build:

| Variable | Value |
| --- | --- |
| `VITE_PLOT_NEW_HOMES` | `https://plot.kalvoe.com` |

Order of the switch:

1. Build the Pages project and check it on its `pages.dev` address with a
   throwaway job. Don't save real jobs there: that address isn't the new home.
2. Add `plot.kalvoe.com` as the project's custom domain and update its DNS
   record, which today points at the Vercel project. Jobs already saved at
   plot.kalvoe.com stay, because the address doesn't change.
3. Deploy branch `claude/plot-old-home-sender` to the Vercel project's
   production with `VITE_PLOT_NEW_HOMES=https://plot.kalvoe.com` and
   `VITE_PLOT_ANNOUNCE_MOVE=1`. It is the build Vercel runs today plus the
   sending half of the move, so the old address keeps working and shows a
   "Plot has a new address" banner. Rolling back is one click in Vercel.
4. Check the move in a real browser: save a test job on the old address, open
   `https://plot.kalvoe.com/?plot-move=receive`, bring the jobs over, and
   confirm the job opens. Nothing on the new address is overwritten.
5. Keep the Vercel project up until people have had time to move their jobs.
