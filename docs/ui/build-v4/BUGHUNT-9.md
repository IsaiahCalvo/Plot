# Bughunt 9: the selection bar, Move to Sheet, the job Excel, plot device add --from and the cache

2026-10-03, on `claude/gallant-brahmagupta-12ilw6`. A test job built with `plot` (two floors, an MDF and an IDF 2 with a Switch Device each, Verkada cameras, an AC41 with A6 doors, two C2 doors and an M4 gateway, a V17 head end, a V18 amplifier on zones "1, 2", speakers), then worked on the desk: the dev server (Vite, port 5191) on a throwaway jobs root under the worktree (`.bh9/root`, deleted after), Chromium at 1440 x 900 through Playwright, one browser at a time. Issued sets read with `pdftotext -layout`; H02 (the AC41) and B02 looked at with `pdftoppm -r 100`. I read BUGHUNT-7 and 8, DECISIONS-AUDIT-5, RAYON-PARITY-5 and the end of `typicals-decisions.md` first; nothing below repeats them or goes against a dated ruling.

Scripts: `scripts/bughunt-9-bar.mjs` (opens a job on B01 in Viewport mode and runs a steps file), `scripts/bughunt-9-bar-steps.mjs` (the bar on one and many Devices, a Shape, a mixed pick, Duplicate, Delete, undo, redo, the left panel open). Tests: `test/bughunt-9.test.ts` (11).

**Count:** 11 findings, 10 fixed, 1 left with a recommendation (fixed 2026-10-04, see below).

## Fixed

### 1. A job Excel row Plot could not take held the workbook for good (High)
- Steps: type an IP and a new row "CR-1-09" into the job's Excel; press **Apply Excel edits**; the review says "Not imported: CR-1-09 ... Plot can't tell its Block from the prefix"; close it without adding it. Then set an IP in Plot.
- Was: the save's keep rule (bughunt 8) saw a row the job lacks, so every save after that left the workbook alone and said "Your job Excel has edits Plot lacks". Plot's own IPs never reached the workbook, and Apply only showed the same review again. A cell he settled as "Keep mine" in the clash prompt did the same.
- Now: once he applies the job's Excel, that workbook counts as seen. The applied copy goes to the job's backups as `applied-<time> <name> Patching Schedule.xlsx`, and the save right after writes the workbook from the job. A workbook changed in Excel after he applied it is left alone (the apply passes the workbook's stamp back). `acknowledgePatchingExcel` in `plot-store.ts`, `/api/plots/patching-xlsx-applied` in `local-api.ts`, `main.ts`. Checked on the desk: the toolbar's Apply and its amber line go, C-1-02's IP reaches the workbook, CR-1-09 leaves it and sits in the backup.

### 2. The TypeScript cache could run old code (High, for agents)
- Steps: change a `.ts` file so it keeps its size, and give it its old modified time (a copy with `cp -p`, a sync, `touch -r`, an unzip).
- Was: `bin/ts-cache.mjs` keyed the stripped file on path, size and modified time, so `plot` ran the old code. Shown with an error message changed in `device-batch.ts`: the old words came back.
- Now: keyed on a hash of the file's text. Same speed (about 0.75 s for `device list`; 1.7 s with `PLOT_TS_CACHE=0`).

### 3. `plot device add --from` dropped a row key it did not know (Medium)
- Steps: a JSON row with `"ipAdress": "10.1.1.5"` (a typo), or a CSV saved from Excel with headers "Block, Sheet, At, Location".
- Was: the typo was dropped with no word (the command line refuses an unknown flag); capitalized headers were dropped the same way, so the first row said "names no block"; a JSON file with a byte order mark (Windows PowerShell, Excel) was "not JSON"; a bad row gave no row number.
- Now: a key the command does not take is refused, naming the row: `Row 2 of typo.json has "ipAdress", which plot device add does not take. It takes: ...`. Case does not matter ("Block" is block). A byte order mark is dropped. Any refusal names its row ("Row 2 of bad.json: There is no Block "Nope" ..."), and stdin reads "the list on stdin", not "-". `device-batch.ts`, `commands-device.ts`.

### 4. A Device moved to another floor could never get that floor's tag (Medium)
- Steps: Move to Sheet C-1-02 from B01 to B02, then Renumber it (the bughunt 8 write-up says Renumber gives it the floor's tag).
- Was: every schedule said "Out of step: C-1-02 sits on a floor 2 Sheet, but its tag says floor 1.", and Renumber gave it C-1-02 again, since it numbered on the Device's old floor.
- Now: Renumber numbers a Device on its plan Sheet's floor and gives it the next free number there (C-2-02; the floor-1 number is never handed out again), and the out of step line adds "Renumber it to give it a floor 2 tag." Move to Sheet itself still keeps the tag, as ruled. `renumber.ts`, `renumber-ui.ts`, `set-schedules/sync.ts`.

### 5. `plot device move --sheet A01` put a camera on the cover (Medium)
- Was: only schedule and detail Sheets were refused; a Device moved to the cover, the legend or a riser vanished from every plan.
- Now: "Move Devices to a floor plan Sheet, like B01. A01 is not one." (`model.ts`).

### 6. An amplifier with more zones than channels dropped a zone with no word (Medium)
- Steps: AMP-1-01 (V18, two channels) with Zone "1, 2, 3", a speaker on zone 3.
- Was: two 70 V lines, as ruled, but nothing said zone 3 had none; the zone 3 speaker was counted on "channel 3".
- Now: Issue says "Paging: AMP-1-01 lists 3 zones, but its V18 has 2 channels, so Zone 3 gets no 70 V line. Feed it from another amplifier." (`paging-check.ts`, `ampChannels` in `paging-zones.ts`).

### 7. The selection bar covered the Devices under it (Medium)
- Steps: pick C-1-01; the 300 px bar sits just above it; click C-1-02 a little further along the row, under the bar's words.
- Was: the bar took the click, so the camera under it could not be picked.
- Now: only the bar's buttons take clicks; a click on its words or gaps goes to the plan. `edit.css`.

### 8. The minimap moved the Sheet in Viewport mode (Low)
- Steps: in Viewport mode, Shift M, click the minimap.
- Was: the whole Sheet slid away, though Viewport mode freezes the Sheet camera and moves only the plan.
- Now: in Viewport mode the minimap does nothing on a click and its tooltip says "The Sheet stays still in Viewport mode. Press Done, then click here to move around it." A drag also ends on a pointer cancel or a move with no button down, so a lost button-up never leaves hover panning. `minimap.ts`.

### 9. `plot device move --sheet` on a Device on no Sheet said "Give --by" (Low)
- Now: "C-2-01 is not on a Sheet yet. Place one with --sheet B02 --to x,y."

### 10. The bar's Send to closet said "Sent to that closet" (Low, words)
- Now: "Sent C-1-01 to IDF 2 (210)", or "Sent 2 Devices to ...".

## Left, with a recommendation

1. **Fixed 2026-10-04 (`test/bughunt-9-left.test.ts`): Devices go only on a floor plan, a Section B plan Sheet.** No sample job, test or doc put Devices on a key plan or riser on purpose (the key plan is drawn on the B Sheets; risers and system diagrams draw their own boxes). `plot device add` (one, many `--at`, `--from`), `plot device move --sheet`, and the desk's drop, paste and place now refuse any other Sheet, naming the floor plans: "A01 is not a floor plan. Place Devices on B01 or B02." A `--from` row says its row number first. The paging, LENS and clock diagrams Plot adds in Section C are plan-kind Sheets, so Move to Sheet used to list and take them; it now lists the B Sheets only (`holdsDevices` in `sheet.ts`). **`plot device add` still drops a Device on the cover (Low, for agents).** `plot device add --sheet A01` still drops a Device on the cover (the desk does not offer it). Recommend refusing `dropDevice` on any Sheet that is not a floor plan, as Move to Sheet now does; it needs a look at whether any job puts Devices on a key plan or riser on purpose.

## Checked and fine

- **Selection bar**: one camera (Move to Sheet, Duplicate, Send to closet, Typical, Delete); three Devices; a Line (Duplicate, Delete); a Line and a camera ("2 items"); the corner camera (bar above, held inside the canvas); the switch near the top; zoomed far in (hidden when the pick leaves the screen) and out; switching to B02 (gone) and back; Duplicate, Delete through the Renumber / Leave a gap dialog, undo and redo (the bar follows the pick each time); Move to Sheet from the bar keeps the IP and port, one Ctrl Z brings it back; Typical for two cameras, undo; a read-only second tab picks nothing, so no bar.
- **Send to closet from the bar** moves C-1-01's cable from SW-1-01 port 1 to SW-2-01 port 3; the amplifier stays on PA-1-01 port 7 (ruled); undo puts both back.
- **Shift M and U** typed in a text field or the Blocks search do nothing.
- **PIM tags** stay unique across C2 and M4 (PIM-01-01, PIM-01-02, PIM-02-01 after a Move and Renumber). H02 draws the AC41 with the M4 on AUX and the second PIM chained; a third door past the four ports reads "No port".
- **Per-zone amp lines**: ZN-01-01 and ZN-01-02 on the cable schedule.
- **Rename with unapplied edits**, twice: the workbook follows each name and keeps his IP.
- `plot device add --from` with JSON, CSV, stdin, `x`/`y` keys, an empty list; one bad row writes nothing.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`, after the last code change: 254 files passed, 3 skipped; 3046 tests passed, 3 skipped.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (34 files, 13.05 MB).
