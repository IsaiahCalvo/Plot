# Plot v4 integration: nine branches into one

Built 2026-10-02 from `claude/gallant-brahmagupta-12ilw6` at 4ee9a0f.
Merged with `--no-ff` in this order, no rebase, no force:

1. `plot-v4/model-linking` (clean)
2. `plot-v4/agent-native` (clean)
3. `plot-v4/workflow-ux`
4. `plot-v4/front-of-set`
5. `plot-v4/wall-fields`
6. `plot-v4/panel-layouts`
7. `plot-v4/risers`
8. `plot-v4/schedules`
9. `plot-v4/floor-plans`

`npx tsc -p tsconfig.json --noEmit` was clean after every merge.

Rule used throughout: where two branches had the same idea, model-linking's
version is the stored one and the other branch reads or writes it.

## The three big reconciliations

### Closets: model-linking vs wall fields vs risers

Three branches each stored closets their own way.

- **Kept:** model-linking's `Project.closets: Closet[]`,
  `Project.closetFloorRules` and `Device.homeClosetId`. `Closet` gained
  optional `building` and `contents`; `FloorRule` gained optional `building`.
- **Risers:** its `Project.closets: ClosetPlan` is gone. Only what the
  riser alone owns moved to a new `Project.riser`: `mainClosetId`,
  `backbones` and `hiddenSystems` (PLT key `riser`). `closetPlanOf()` is now
  a cached, read-only view built from the model lists, so the riser's
  drawing code did not change.
- **Risers' actions:** `addCloset`, `editCloset` and `deleteCloset` had the
  same names as model-linking's but different shapes. Model-linking's shapes
  won (`{ closet }`, `{ closetId, patch }`). `setFloorCloset` became
  `setFloorRule`, which now takes a `building`. `setDeviceCloset` became
  `setHomeCloset`. model-linking's `addCloset` now takes an optional name and
  room. The riser's own actions stay: `setMainCloset`, the three backbone
  actions, `setRiserSystems` and `setSheetBuilding`.
- **Risers' behavior kept:** `prepareClosetLinkAction` runs before
  model-linking applies a closet action. It does the auto names (MDF, then
  IDF n), one name per building, floors 1 to 200, length limits, default
  contents, and the riser's error wording. `riserInStep` gives each new IDF
  a fiber backbone to the MDF and adds N1 or N2 when missing. It also keeps a
  main closet and redirects a deleted closet's backbones. This also covers
  closets an agent adds through `plot act`.
- **Wall fields:** `closets?: ClosetBook` is gone. Its wall and network
  settings moved to `Project.closetSettings`, keyed by closet id, or by room
  key when the job has no closets yet. Its `setDeviceCloset` and
  `setFloorCloset` were dropped in favor of model-linking's. When the job
  has closets, the G wall fields draw exactly those. Devices are homed with
  the riser's `deviceHome`, so Sections G and C always agree. With no
  closets, it still finds them from the ACP and switch rooms, as before.
- Callers and tests updated to the new shapes: `closets-bind.ts`,
  `test/riser*.ts`, `scripts/riser-job.ts`, and one by-hand homing test in
  `test/wall-fields.test.ts`.

### Cable records: model-linking vs schedules

- The Cable Schedule reads model-linking's runs when the job's links hold a
  Device's runs. That gives one row per run, with a composite cable opened
  into its parts.
  - The tag comes from model-linking's `cableTag`; a typed label wins.
    Composite parts keep their wiring cable's own head (DC-, REX-).
  - "To" is where the run really lands (`endText`, for example "SW1 port 12")
    once it is landed, else the Typical's home.
- Devices with no runs (TBD) still get the schedules branch's own rows.
- Both branches already gave a second run of one code "-2".
- The set-schedule layouts, Sheet views and `setSchedulesInStep` also watch
  `cableRuns` and `equipment`.

### Panel field (panel layouts) vs model-linking cables, riser closets

- A door lands on the ACP its model-linking cable run lands on first
  (a run end at equipment whose `deviceId` is the ACP). Next comes the
  Panel field, then the nearest ACP.
- A new "Two panels" finding catches a Panel field that names a different
  ACP than the landed cable.
- The Access Schedule's panel (`panelFor`) now asks the panel layouts first,
  so Sections I and H name the same ACP. Only Plot's own guess stays on the
  door's floor.
- Panel layouts do not use closets, so they had no closet conflict.

## Every textual conflict

- **workflow-ux:** in `print-ui.ts`, the Issue dialog keeps model-linking's
  link problems and workflow-ux's set warnings side by side.
- **front-of-set:**
  - `model.ts`: the Project keeps the link lists plus `front` and
    `issues`, and `applyActionCore` tries front actions, then link actions.
  - `main.ts`: one `print.ts` import (with `sheetsForIssue`), the vendor art
    boot and the issue record.
  - `print-ui.ts`: the revision record fields sit beside the warnings.
- **wall-fields:**
  - `detail-sheets.ts`: `makeDetailSheet` is exported and keeps
    workflow-ux's set-wide title lines; G Sheets copy them too.
  - `detail-sheet-view.ts`: the cache key is the union of both branches'.
- **panel-layouts:**
  - `detail-sheets.ts`: panel-layouts' title map, plus "skip Section G",
    plus the title lines.
  - `print-details.ts` and `detail-sheet-view.ts`: a Sheet draws as a panel
    layout first, then a wall field, then Typicals.
  - `print-ui.ts`: the panel findings section is added.
- **risers:**
  - `print.ts`, `desk.ts`, `sheet-actions.ts`: front, riser and later
    set-schedule Sheets are all generated Sheets.
  - `chrome-state.ts` and `left-panel.ts`: the rail has both Closets and
    Links panes.
  - `model.ts` holds the closet work above.
- **schedules:**
  - `model.ts`: adds `setSchedulesInStep`.
  - `main.ts`: the issue record imports and the set-schedule imports.
  - `print.ts`, `sheet-actions.ts`, `desk.ts`: the generated-Sheet lists.
- **floor-plans:**
  - `device.ts`: keeps `homeClosetId` and `tagAt`.
  - `model.ts`: adds `PathwayAction` and `pathwaysInStep`.
  - `selection-panel.ts`: the Panel section and the pathway section, plus
    both field handlers.
  - `schedule-grid-map.ts`: the camera grid keeps the lens, switch and IP
    columns and adds Cable length and Pathway.
  - `icons.ts`: has both `network` and `matchline`.
  - `test/schedule.test.ts`: the Door Schedule header is now `... Hardware,
    Panel, Location, Description, Cable length, Pathway`.
- **Pathways:** model-linking's per-run `pathway` and `lengthFt` record has
  no drawing UI. floor-plans draws shared routes on the Sheet. Both are kept.
  The Door and Camera Schedules' Cable length uses a length set on the
  Device's model-linking run first, else the drawn route's.

`applyAction` now runs, innermost first: walls follow, dimensions, patching,
counters, device links, `runsInStep`, `setSchedulesInStep`, `detailsInStep`,
`wallsInStep`, `risersInStep` (`riserInStep` included), `pathwaysInStep`.

## Fixes found by testing the merged app

- **`plot act` refused the new branches' actions.** The agent action
  catalog only read the old action files. It now also reads
  `links/actions.ts`, `front-actions.ts`, `closet-actions.ts`,
  `wall-fields/actions.ts` and `pathway-actions.ts`.
- **Every library Verkada door was a "Wrong landing" on an AC42.**
  The base's library re-audit (645e5b3) renamed the REX supply terminals to
  `12V+ (AUX; AC12: 12V Out +)`. The panel-layouts branch predates that
  commit. `VERKADA_SHARED` now accepts both names.
- **Adding the cable schedule or BOM renumbered the G wall field** (G1 to
  G3). Set schedules now take the numbers after the wall fields.
- **Speed.** `panelJob` ran the circuit checker on every edit just to title
  the H Sheets. The 300-camera wall-fields test went from about 1.5 s to 6 s
  and timed out. Its findings are now computed on first read.
- **Missing tool.** `pdftotext` and `pdftoppm` were missing on this machine,
  which made the pathways and match-lines walks throw. I installed
  `poppler-utils` and both then passed.

## Generated files

No branch changed `src/demo/demo-job.json` or the review manifest
(`docs/ui/build-v3/typical-gen/review/manifest.json`), so nothing needed
regenerating or hand-merging. Both are as at 4ee9a0f.

## Test and walk results (final code, Chromium at /opt/pw-browsers)

Every run used a throwaway `PLOT_JOBS_ROOT` under the session scratchpad.

- `npx tsc -p tsconfig.json --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 157 files and 2055 tests pass, browser
  tests included. Two files skip: the wall-fields branch's opt-in preview
  writers, which run only with `WF_PREVIEW` set. Nothing was skipped or
  turned off.
- `npm run test:walk`: 97 steps, 0 failures.
- `npm run test:audit`: passes, with no failures.
- Branch walks, each on its own dev server:
  - model-links: 15 of 15
  - agent-follow: all pass
  - front-of-set: 15 of 15
  - wall-fields: 13 of 13
  - riser: 13 of 13
  - floor-plans: all pass
  - pathways: all pass
  - match-lines: 30 of 30
- End-to-end at 1440 wide (`integration/` screenshots in the session
  scratchpad): 39 of 39 checks pass, with no page errors.
  - New job; it opens with A01 to A03 and B01.
  - Placed the demo plan at 3/16" = 1'-0".
  - Copied A6 and N1. Added three doors on A6 and four cameras on N1, plus
    an ACP and a switch.
  - Added an MDF and IDF 1; IDF 1 got its N1 backbone.
  - Plot built C01 (riser), G01 (wall layouts for MDF and IDF 1), and H01
    and H02 (panel layouts).
  - All five schedules opened and went on Sheets (G02, G03, I01, K01, N01).
  - The cover, Legend and Drawing List draw.
  - Issue listed set, link and panel warnings and wrote a 15-page PDF.

## Left open

- Model-linking's own checker (`links/closets.ts` `homeClosetOf`) still
  ignores the building when it checks a Device's closet. The riser and the
  wall fields use the riser's building-aware `deviceHome`. On a campus job
  the Links pane's "wrong closet" check could disagree with the riser.
- floor-plans' home run still defaults its closet label to "IDF-1". It does
  not use the job's closets yet.
- Wall fields (Section G) and panel layouts (Section H) each pick Verkada
  controllers and Altronix supplies with their own rules. They agree on the
  test jobs, but there is no shared gear model yet.
- A riser-branch PLT saved with `closets` as an object (never shipped) is
  not migrated; its closets read as none.
