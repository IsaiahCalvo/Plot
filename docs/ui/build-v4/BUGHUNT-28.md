# Bughunt 28: bughunt 27's left list, then a two-building campus with a guard booth and a gate

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 27's "Left" list (items 2 to 5; item 1, the panic-bar exit, waits on Isaiah; elevator Typicals and the stacked IDF drawing were left alone as asked). Part 2 builds a kind of job the last hunts did not: a two-building campus with a site plan, fiber between the buildings, the MDF in one building and an IDF in the other, outdoor cameras on the building walls, and a guard booth with a vehicle gate. It issues the set and reads every page against the Schneider guide (`docs/design/schneider-guide/`). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 28"), and Isaiah may overrule it.

How: `plot` (headless) built the job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-28-desk.mjs`, one step per run). The issued set (27 pages) was read with `pdftotext` and every page drawn with `pdftoppm` and looked at; B01 to B03, C01 to C04, G01 to G04, H03, K01, L01 and O02 up close.

Tests: `test/bughunt-28.test.ts` (9). Each fails before its fix and passes after, except the one that guards the head-end swap's words, which passes on both sides by design.

## Part 1: bughunt 27's left list

1. **Panic-bar exit with no Typical.** Left alone; it waits on Isaiah.
2. **A Nyquist amplifier on its own named a head end and a switch the job lacks (Medium). Fixed.** On a job with no V17, V18's note 1 now says "The Nyquist system controller finds the amplifier on the network; one CAT6 (A1) to the network switch in the closet carries its audio and control." and its CAT6 goes "To Network Switch in Closet", and Issue warns "AMP-1-01 needs a Nyquist system controller to page, and the job has none. Add a PA head end (Type V17), or give it the Typical of the amplifier you use." The speaker detail's existing-wire words (caption "(Existing Zone)", "existing, toned and labeled", note 1 "Head-end swap on existing wire") print only when the wire is existing: a V17 on the job, or a paging Device marked Existing, Relocate or Remove. Else V11 reads as new cable. The words change as the detail page prints them; the job's stored Typical and anything he typed are left alone (`typical-job-words.ts`, `detail-sheets.ts`, `systems/paging-check.ts`).
3. **An amplifier's zone line counted on top of its speakers' (Low). Fixed.** G02 and the Bill of Materials count an AMP's own U1 once, as bughunt 19 ruled for V17; the Bill of Materials now counts V17's once too (it read "4 runs" for three speakers). The Cable Schedule keeps the amplifier's row naming its zone under the zone's tag, as bughunt 7 and decisions audit 5 ruled; dropping it broke five of their tests, so it stays (`wall-fields/gear.ts`, `set-schedules/cable.ts ownZoneLine`, `bom.ts`).
4. **A duplicated site plan became floor 2 (Low). Fixed.** Duplicate's card offers a site plan its own floor; a floor plan still gets the next (`sheet/duplicate-ui.ts nextDuplicateFloor`). On the desk the campus's site plan card offered floor 1, and the copy's camera took a floor 1 tag.
5. **I01 read "DC(T2),LU(T2)" for an AD-400 (Low). Fixed.** A lock whose part says it holds a card reader or REX lists them: "CR(T2),DC(T2),REX(T2),LU(T2)" (`set-schedules/access.ts builtIns`).

## Part 2: Riverbend Logistics Campus

Job "Riverbend Logistics Campus" (`scripts/bughunt-28-job.ts`, plan from `scripts/bughunt-28-plan.mjs`, "Not a real site" on every page): B01 the site at 1" = 40'-0", B02 the Admin Building and B03 the Warehouse at 1/8" = 1'-0", each building its own floor 1. MDF 114 in the Admin Building (main), IDF 210 in the Warehouse, a small switch in the Guard Booth (G1) on the site plan, each linked to the MDF by fiber (N1). Doors 100 and 112 on ACP-1-01 (AC42), 200 on ACP-1-02 (AC42), the booth door G1 on its own AC12 (ACP-1-03); the vehicle gate's TD53 pedestal (D2); five domes and a fisheye; seven CB53-E bullets on outside walls (one drawn on the site plan on the Warehouse's corner); four WAPs.

What Issue asked first, and what a person would then do: the site plan's Warehouse camera homed to the guard booth, 405 ft off ("send C-1-12 to a nearer closet"), so it was sent to the IDF and given a home run; the booth door rode the MDF's panel across the lot in indoor cable ("land CR-1-04 on a panel in Guard Booth"), so the booth got an AC12. Both warnings were right and plain.

### Found and fixed

1. **H01 said an AC12 is powered by "Built-in supply, 120 VAC" (Low).** The AC12 runs on PoE (its wall layout's current table already said "PoE"). H01 now prints "PoE", and a Panel Type page of AC12s says "its board and power supply are inside", with no battery (`panel-layout/schedules.ts`, `notes.ts`).
2. **A duplicated site plan's door stayed on the source's panel (Low).** Its Panel field still named ACP-1-03, so the copied door rode the backbone to the guard booth and the copied ACP-1-04 had no door. A copied door now names the copied panel when the panel was copied with it (`duplicate.ts withCopiedPanels`).
3. **Issue called a typed AC12 "Model unknown" (Low).** A panel with only the gate's intercom on it read "Plot doesn't know AC12". A typed Model Plot knows stays known (`panel-layout/build.ts`).
4. **N01 left the Warehouse fisheye's Ceiling Type blank (Low)** while its domes read "Open to Structure". The room decides even when the mount names no ceiling (`set-schedules/camera.ts`).

### Tried and held up

- **Campus riser:** C01 "Campus Backbone Riser" draws the three closets and two fiber backbones; C02 to C04 each building's riser, each naming the other buildings' closets with their pages ("To IDF (210), 1st Floor, Warehouse (See C04)").
- **Closets by building:** G02 to G04 one wall layout and rack per closet; the site plan camera on the Warehouse's wall sits in the IDF's group after "Send to closet".
- **Undo and redo:** deleting C-1-07 on B03 with Renumber closes the tags up across both buildings and the booth (C-1-13 becomes C-1-12 on its booth port); Ctrl Z, Ctrl Shift Z and Ctrl Z again hold on disk.
- **Move between buildings:** Move to Sheet takes C-1-05 from the Admin Building to the Warehouse and re-lands it on SW-IDF port 11; Ctrl Z puts it back on SW-MDF port 5. The command line's `device move --sheet` does the same.
- **Rename and reopen:** renaming from Search renames the PLT and the Patching Schedule xlsx; a reload opens the job with the new name in the title block.
- **Phone width (390 x 844):** A01, A02, B01 to B03, C01, C03, D01, G04, H01, H03, I01, K01, L01 and N01 with no sideways scroll; the gate intercom found by Search with its card; the Issue dialog whole.

## Left, with a recommendation

1. **General note 3 points every campus plan at C01 (Low).** B02 and B03 say "See C01 for closets, backbones and head-end equipment"; C01 shows only the backbones, and each building's closets and head end are on its own riser (C02, C04). Recommend: on a campus, a building's plans point at that building's riser; the site plan keeps C01. It needs the note to know which Sheet it is on.
2. **A duplicated site plan with no closet tag homes its Devices to the MDF (Low).** The copy's booth door and camera run to MDF (114) across the lot, and Issue says to place a closet tag or draw a home run, which is right but the copy no longer shows the booth's tag. Recommend: leave it, or copy a site plan's closet tags' homes with it, if Isaiah wants copied site plans.
3. **Doors copied by Duplicate keep their door numbers (Low).** The copied site plan held a second door "G1" and a second "GATE", so I01 lists each twice. Duplicate carries the door field on purpose (critique 8); recommend Issue warn when two doors share a number.
4. **The guard booth's switch is named "SW-Guard Booth" and its rack elevation hangs the name on a leader (Low).** Recommend: a short closet name ("GB") for Isaiah to type, or leave as is.
5. **Bughunt 27's panic-bar exit, elevator cab reader and camera, stacked IDF door cables:** stand as they were.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended). UI audit 29's Abbreviations list, I01 lock power padding and the File menu label were not touched.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 405 files passed, 3 skipped; 4,156 tests passed, 3 skipped.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.83 MB).
