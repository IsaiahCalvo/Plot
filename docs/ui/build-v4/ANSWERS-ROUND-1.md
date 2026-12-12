# Isaiah's answers, round 1: what changed

Built 2026-10-02 on `claude/gallant-brahmagupta-12ilw6`. Each ruling is also one dated line at the end of `docs/spec/v2/typicals-decisions.md`.

## Per ruling

1. **Door with no panel on its floor.** Done. The access schedule's sync check no longer says a door with no access control panel on its floor is out of step (`set-schedules/sync.ts`). The Panel-field typo check ("No ACP has that tag") stays.
2. **Camera schedule IP column.** Done. The printed Camera Schedule and the camera grid card drop the IP column. The IP field stays on each Device and in the Patching Schedule. The AV schedule keeps its IP column (the ruling named cameras only).
3. **No "-2" on a second cable.** Done. Two cables of one code share the Device's cable tag; the Device's bubble shows the count Schneider's way, "(2)A1", and two codes as "L,A1" (already so). The code joins a tag only when a Device runs more than one kind of cable. The tag checker no longer flags one Device's same-code cables (`links/resolve.ts`, `links/check.ts`, `set-schedules/cable.ts`).
4. **Site and address per Sheet.** Done. Typed once and shared by default, as before. New: the title block panel's "Site for" pick, "Same on every Sheet" or "This Sheet only" (`Sheet.ownSite`, action `setSheetOwnSite`, `plot sheet own-site <job> <sheet> [--off]`). A Sheet on its own never takes the set's edits and never pushes its own to others. Systems stays shared. Turning it off takes the set's site and address back. The Cover reads the set's site.
5. **U2 call-switch bus.** Done. U2 is "23AWG – 4P (CAT 6)" in the seeded cable table and `cable-codes.md`.
6. **Room vs typed Location.** Already so in the schedules (typed wins, the Zone fills a blank). New: the desktop Device panel's Location is a field, the room shown gray; clearing it gives the room back.
7. **Gauge for a cable with no part number.** Done. The BOM and the Legend's Cable Types print gauge and conductors where the part number is blank ("18/4", "22/4", "22/2 twisted pair, shielded", "CAT 6A"); the BOM's maker says "Any". C2's PIM now runs a G2 data pair (new code: 22AWG 1 pair, shielded, any maker, no part number) and an E2 power pair, in place of one L1. The C2 review picture and manifest were redrawn.
8. **Headless agents.** Already so: without `PLOT_URL`, `plot` writes the job files itself, and an open desk follows each write as "Outside edit: …". No guard needed the app. The skill and `plot-for-agents.md` now say headless is the default. Proved with a new test and a throwaway job (`PLOT_JOBS_ROOT` in the scratch folder).
9. **N13 pole box.** Done. The NetWaySP4BTWPX is drawn as the enclosure ("Altronix NetWaySP4BTWPX, Outdoor Enclosure"); the NEMA 4X box is gone; the switch and the surge protector with its ground sit inside it. Review picture and manifest redrawn, as INTEGRATION-2 did.
10. **Lock cable label.** No change: "To Lock Power Supply".
11. **Symbol color.** Done. The PDF printed plan symbols in black since wave 2; it now keeps their color by default. Black is a per-job option, off by default: the Project panel's "Symbol ink" pick (`blackSymbols`, set through `setSymbolStyle`).
12. **IDF uplink.** Done. A new IDF's backbone defaults to one A1 (CAT6) to the existing switch, in the same building or not. `fiberBackboneCables` gives the fiber option (N1 in a building, N2 between buildings); the backbone's cable field still takes any codes. The IDF rack typical's own fiber run (net-rack U2) was left as drawn.

## Looked at in the app

`scripts/answers-round1-look.mjs` (throwaway jobs root, 1440 wide), 6 of 6: C-1-01's tag reads "(2)A1 | N1"; its two Cable Schedule rows both read C-01-01, no "-2"; the camera schedule has no IP column; B01 prints the set's site, B02 prints its own, and B02's title block panel reads "This Sheet only".

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 162 files passed, 3 skipped (env-gated); 2142 tests passed, 3 skipped, 0 failed.
- `npm run test:walk`: 97 steps, 0 failures (desktop and phone, throwaway jobs root). A first run failed at a reload while the disk was full (ENOSPC on the VM); it passed once space came back.
- `scripts/answers-round1-look.mjs`: 6 of 6.
