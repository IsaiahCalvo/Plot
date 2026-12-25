# Plot on the web (KAL-581)

Plot runs as a website as well as on a desktop with its local server. The
website is the in-browser build (`npm run site:build`, output `dist-site/`):
the whole app, with jobs kept in that browser and two made-up sample schools
on the first visit. It works with no network once loaded.

## Where it lives

Vercel project `plot` on the same team as Survey and Walkthru
(`isaiahcalvo123-5536`, Hobby). `vercel.json` sets the install, build and
output.

## When it deploys

Never on a push or a merge. `vercel.json` has `git.deploymentEnabled: false`,
and `test/vercel-config.test.ts` keeps it that way.

Why: the Vercel account allows 100 deploys a day for all three apps together,
and Plot's live branch has taken more than 50 merges in one day. A deploy per
merge would block Survey's and Walkthru's Nightly.

A deploy is started on purpose, from the live branch, at most about once a
day:

- with the Vercel tools, `create_deployment` with
  `gitSource: { type: "github", org: "IsaiahCalvo", repo: "Plot", ref: "claude/gallant-brahmagupta-12ilw6" }`,
  `project: "plot"` and `target: "production"`;
- or from the project's page in Vercel: Deployments, then Redeploy.

Each deploy counts once toward the 100.

## Job files online

A shared job's `.plt` (its floor plan PDFs and photos sit inside it) is kept
in the Cloudflare R2 bucket `plot-files`, on the same Cloudflare account as
Survey's and Walkthru's files. Someone in the same Survey Project sees the job
under "Shared jobs on other computers" and presses **Copy to this computer**.
The copy lands in its own job folder, still shared in that Project.

- After Plot sends a shared job's details, it uploads that save's file
  (`uploadFiles` in `src/suite/suite-main.ts`). While the job is on screen it
  waits between uploads: 30 seconds plus 10 for each MB, five minutes at most.
  A job that is closed, or whose tab is hidden, uploads its last save at once.
  Closing Plot before that save is up asks first (`lastEditOwed`).
- Someone who copies a job while its newest file isn't online yet gets the
  save before it. Plot says so, and never sends that copy over the newer save.
  Only the save Survey lists goes up, so a "my copy" file never replaces the
  newer one.
- Survey's `plot-job-file` edge function signs each upload or download link
  for 10 or 5 minutes. It checks the caller's role in the job's Project with
  the caller's own token. A viewer may download, and an editor or owner may
  upload. Survey: `supabase/functions/plot-job-file/`,
  `supabase/functions/_shared/plotJobFile.js`, migration
  `20261123230000_plot_kal_581_files.sql`.
- Every R2 operation is charged first to Plot's share of the free tier: 1.5 GB
  stored, 150,000 writes and 1,500,000 reads over a rolling 31 days
  (`plot.r2_limits()`). Past the share, R2 not set up, or R2 down, the job
  stays on the designer's computer, as before. "Not set up" says nothing; the
  other two are said once.
- A new save's file replaces the old one in R2, so each job holds one file.
- The website build turns Survey sign-in off for now (`site-entry.ts`), so
  this is the desktop app's.
