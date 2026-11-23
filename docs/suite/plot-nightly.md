# Plot Nightly

Owner, 2026-11-23: labor hours yes, but only in a Plot Nightly built for
Eastern DataComm. The main Plot must not become an EDC-only tool.

## How it turns on

Survey and Walkthru have a Nightly build: every `beta` flag is on in it.
Plot has one web build, deployed by hand (`plot-on-the-web.md`), and a
command line. A second build would mean a second deploy to keep in step, so
Plot Nightly is a switch instead.

| Where | On | Off |
| --- | --- | --- |
| Desk (web app) | Open Plot with `?nightly=1`. The choice is saved on this device (`plot.nightly`). | `?nightly=0`, or File menu, Nightly, Turn off. |
| Command line | `PLOT_NIGHTLY=1`, or `--nightly` on one command. | Leave both out. |

Code: `src/document/nightly.ts` (`isNightly`), `src/shell/nightly.ts` (the
desk's switch and File menu row), `NIGHTLY_COMMANDS` in
`src/agent/commands.ts`.

## What it holds

- **Labor** (KAL-612): the Labor card in the Schedules pane, and
  `plot labor show|export|rates|calculators|set|save`. Rates and evidence:
  `docs/research/labor-rates.md`.

## Rules

- Off, Plot looks and acts as it always has. No Nightly card, command,
  menu row or word shows. `test/labor-nightly.test.ts` checks both states.
- A job's Nightly data is kept in the `.plt` even with Nightly off, so a
  job made in Nightly loses nothing when opened in plain Plot.
- The one trace with Nightly off: `plot actions` lists `setLabor`, since that
  list is read from the code and must name every action. `plot act` refuses
  it unless Nightly is on.
- A Nightly feature that EDC is happy with moves out of Nightly by taking it
  off `NIGHTLY_COMMANDS` and dropping its `isNightly()` checks.
