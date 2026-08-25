# Plot

Local shop-drawing app for Eastern DataComm. Isaiah is the day-one user. A **Project** is one job. It is stored as a self-contained **PLT** (`.plt`) in the job folder, in the same slot a Visio drawing would occupy. One job folder can hold more than one PLT.

This slice opens Plot on localhost, saves a PLT, puts an Arch D Sheet with the Eastern DataComm title block on an infinite desk, and places a PDF or still-image Underlay in the Viewport. It does not calibrate Drawing Scale, place Devices, or add Notes.

## Requirements

- Node.js 22 or later
- A browser on the same machine

No login. No Electron. The dev server binds `127.0.0.1` only.

## Install, test, run

```bash
npm install
npm test
npm run dev
```

Then open [http://127.0.0.1:5173](http://127.0.0.1:5173).

`npm test` is the contract. It writes real `.plt` files in a temp directory, opens them again, and applies typed actions (`renameProject`, `createSheet`, `editTitleBlockField`, `placeUnderlay`, `nudgeUnderlay`). It never uses OneDrive. Underlay fixtures are generated in temp (a small PNG and a small PDF). The browser UI is not the test seam.

A PDF Underlay uses the first page. pdf.js rasters it with annotations off. A still image skips pdf.js. Nudging the Underlay does not move the title block or the paper. Page space (paper inches) and placed-Underlay space stay separate.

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

A PLT is versioned JSON (`kind: "plot.plt"`, `version: 1`) with a Project and lettered Sections A–Z. Unused letters are empty slots. A Sheet stores its Template (Arch D paper) and title-block fields. `Sheet in Set` counts Eastern DataComm-authored Sheets only. Drawing Scale is `None` until a later calibrate ticket.
