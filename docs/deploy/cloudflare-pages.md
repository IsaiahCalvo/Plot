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
