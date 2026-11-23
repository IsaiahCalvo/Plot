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
