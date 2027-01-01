# Plot

Plot is the shop drawing app of the [Kal Voe Suite](https://kalvoe.com), with
[Walkthru](https://github.com/IsaiahCalvo/Walkthu) and
[Survey](https://github.com/IsaiahCalvo/Survey): devices and tags on the floor
plan, cable runs, riser diagrams, schedules, a bill of materials and issued PDF
sets. It runs on the web at [plot.kalvoe.com](https://plot.kalvoe.com).

| | |
|---|---|
| User guide and CLI reference | [kalvoe.com/docs/plot](https://kalvoe.com/docs/plot) |
| Developer guide (architecture, `.plt`, `.kvjob`, APIs) | [kalvoe.com/docs/developers](https://kalvoe.com/docs/developers) |
| AI agents and MCP | [kalvoe.com/docs/agents](https://kalvoe.com/docs/agents) |
| Changelog | [kalvoe.com/changelog](https://kalvoe.com/changelog) |
| Security | [kalvoe.com/security](https://kalvoe.com/security) |
| Support | [kalvoe.com/support](https://kalvoe.com/support) |

The rest of this README covers running Plot from source.

Local shop-drawing app for Eastern DataComm. Isaiah is the day-one user. A **Project** is one job. It is stored as a self-contained **PLT** (`.plt`) in the job folder, in the same slot a Visio drawing would occupy. One job folder can hold more than one PLT.

This slice opens Plot on localhost, saves a PLT, puts an Arch D Sheet with the Eastern DataComm title block on an infinite desk, places a PDF or still-image Underlay in the Viewport, calibrates Drawing Scale, drops Devices from the Stencil, keeps a movable Notes frame with Viewport Markers, keeps Camera, Door, and Patching Schedules in lockstep with those Devices, including Excel paste and `.xlsx`, and Issues one Arch D PDF of the issued set. Placeholder Figures are fine.

## Requirements

- Node.js 22 or later
- A browser on the same machine

No login is needed to run locally (the hosted site offers optional Kal Voe sign-in for sharing). No Electron. The dev server binds `127.0.0.1` only.

## Install, test, run

```bash
npm install
npm test
npm run dev
```

Then open [http://127.0.0.1:5173](http://127.0.0.1:5173).

`npm test` is the contract. It writes real `.plt` files in a temp directory, opens them again, and applies typed actions (`renameProject`, `createSheet`, `editTitleBlockField`, `placeUnderlay`, `nudgeUnderlay`, `calibrateDrawingScale`, `dropDevice`, `createUnplacedDevice`, `deleteDevice`, `addNotes`, `editNote`, `moveNotes`, `resizeNotes`, `addMarker`, `retargetMarker`, `selectNote`, `selectMarker`, `openSchedule`, `exportSchedule`, `applyScheduleExcel`, `setPatchingTableStyle`, `issueSet`). It never uses OneDrive. Underlay fixtures are generated in temp (a small PNG and a small PDF). Schedule Excel tests use temp dirs, not Isaiah's job folder. Issue writes a real Arch D PDF in a temp dir and inspects MediaBox, page count, title block, Underlay, Devices, and the Patching table. A download click is not the pass. The browser UI is not the test seam.

A PDF Underlay uses the first page. pdf.js rasters it with annotations off. A still image skips pdf.js. Nudging the Underlay does not move the title block or the paper. Two-point calibration sets Drawing Scale on Viewport contents only. Paper size and the title-block strip do not change. The same calibration can be stored for this page, all pages of that PDF, or a typed range. Page space (paper inches) and placed-Underlay space stay separate.

## Jobs folder

Intended jobs root on Isaiah's PC:

`C:\Users\icalvo\OneDrive - Eastern DataComm, LLC\Documents\Projects\<job>`

Plot uses that path when it exists. Cloud and other machines fall back to `~/Plot-jobs`, or to `PLOT_JOBS_ROOT` when that environment variable is set.

## One seam

UI clicks and tests call the same document functions:

- `createProject`
- `savePlot`
- `openPlot`
- `applyAction`
- `issuePlot` / `renderIssuePdf`

A PLT is versioned JSON (`kind: "plot.plt"`, `version: 1`) with a Project and lettered Sections A–Z. Unused letters are empty slots. A Sheet stores its Template (Arch D paper), title-block fields, and building floor. `Sheet in Set` counts Eastern DataComm-authored Sheets only. Drawing Scale is `None` until two points on the Underlay are calibrated to a typed length. The title-block field then shows a human-readable scale such as `1/8" = 1'-0"` or `1" = 10'-0"`. A Device is a numbered drop of a Block. The plan label is only that name. Cable and Typical stay reserved and are not drawn. Notes live in page space as `Note:` plus a numbered list. Markers live in the Viewport and show the list number. The puff on a Marker is not the Cloud tool.

### Hosted sign-in

Set `VITE_TURNSTILE_SITE_KEY` in the Plot Pages build to enable the
challenge in the password sign-in dialog. The site key must allow
`plot.kalvoe.com`, and Survey Auth must validate it with its matching secret.

Without the key, or when the widget can't load, Plot asks for the check only
when Survey Auth answers `captcha_failed`. It then runs in a frame of
`accounts.kalvoe.com/check` (`src/vendor/survey-feel/humanCheck.js`), so
`public/_headers` must keep that address in `frame-src`.

### Plot cloud jobs from MCP

Set `KALVOE_AGENT_TOKEN` in the MCP server environment, or start
`plot mcp --token <token>`. Use `plot_cloud_list_jobs` to get a job ID,
`plot_cloud_pull_job` to write a new local `.plt`, and the usual CAD
tools with that local file path. Cloud file paths must stay inside the Plot
jobs root. Relative paths start in that folder. `plot_cloud_push_job` replaces
the selected cloud job's file. Coordinate edits before pushing. Survey's file commit uses
the latest completed upload and does not change the job metadata revision.

A Supabase user access JWT works with Survey's existing Plot API. A scoped
`sat_` token needs Survey to accept it in `plot-job-file` for list, download,
upload and commit, with scope and project role checks. Survey's current
endpoint uses Supabase JWTs. MCP never uses the browser sign-in challenge.
