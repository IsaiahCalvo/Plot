# Decisions audit 6: the 2026-10-03 rulings, against the code since audit 5

Run 2026-10-04 on `claude/gallant-brahmagupta-12ilw6`, the same way as audits 3 to 5 (read first; nothing below repeats them). Scope: the 16 commits after audit 5 (`git log d801e23..af8f183`): unique PIM tags, the M4 on the AC41's AUX, the job's Excel (apply, rename, backups), rows from Excel taking the job's Block, Move to Sheet, Renumber on the Sheet's floor, `plot device add` in batches, the TypeScript cache, the selection bar, the minimap in Viewport mode, Arc on U, and amplifier zones past the channel count.

`typicals-decisions.md` holds no ruling dated 2026-10-04 yet, so the dated rulings checked are the 2026-10-03 ones, with the coordinator's answers recorded in BUGHUNT-8 and BUGHUNT-9.

## Summary

| Status | Count |
|---|---|
| Rulings and coordinator answers checked | 14 |
| Built as ruled | 11 |
| Fixed in this audit | 3 |
| Left open, with a recommendation | 2 (both fixed after, 2026-10-04) |

## What I fixed

Tests: `test/decisions-audit-6.test.ts` (6).

1. **A zone past an amplifier's channels still named a channel the amplifier lacks.** Ruling (bughunt 7): an amplifier runs one 70 V line per zone, up to its Typical's channels (V18: two). Bughunt 9 added the Issue warning for Zone 3, but the cable schedule's To still read "AMP-1-01, Ch 3" for the zone 3 speaker, the zone schedule named the same channel, and the amplifier load check counted it. Now a zone past the channels is on no channel: the speaker's To is blank, and the only word is the ruled warning. The "Feed Zone 3 from an amplifier: type its zone number in an AMP's Zone field" warning no longer fires on top of it, since the number is typed. Three or more extra zones read "Zone 3, Zone 4 and Zone 5". `pagingZones` in `systems/paging-zones.ts`, `paging-check.ts`.
2. **A rename onto a name that already had a backups folder wrote over Excel edits not yet applied.** Coordinator's answer (bughunt 8, left item 4): a rename carries the job's Excel and keeps edits he has not applied. The keep rule reads a note of what Plot last wrote, kept in the job's backups folder. When the new name already had a backups folder (left by an older job of that name), the old folder stayed put, the note stayed with it, and the save after the rename took his workbook as Plot's own and wrote over it. The note now goes along (`renamePlot` in `plot-store.ts`).
3. **Move to Sheet words.** "Those Devices are already on Second Floor" now names the Sheet by number, "C-1-01 is already on B01."; "A spot moves one Device; move several without one" reads "A spot is for one Device. To move several, leave the spot out." (`move-to-sheet.ts`).

## Built as ruled (checked, no change)

- **Unique PIM tags** (2026-10-03, audit 5 left): two C2 doors and an M4 on floor 1 run PIM-01-01, PIM-01-02 and PIM-01-03 on the cable schedule; no "2 cables are tagged" warning.
- **M4 on the AC41's AUX** (2026-10-03): H02 draws "Gateway Type M4 (GW-1-01, AC41 AUX)", the second and third PIM print "AUX A (chained)", "Separate 12 VDC supply +", and the termination schedule gives the gateway "AUX", no door port. Looked at with `pdftoppm -r 100`.
- **Job Excel apply and backups** (bughunt 8 and 9): an applied workbook goes to the backups as `applied-<time> ...xlsx`; a workbook changed after the apply is left alone (stamp check); the backups list shows only PLT backups, so these files never show up as restore points.
- **Excel rows take the job's Block** (bughunt 8, left item 3): in a CD53 job, "C-1-09" comes in as "Verkada CD53".
- **Move to Sheet keeps tag and landing** (coordinator's brief): `plot device move C-1-03 --sheet B02` keeps C-1-03, its IP and SW-1-01 port 3, one undo step.
- **Renumber uses the Sheet's floor** (bughunt 9): Renumber then gives C-2-02. Because its floor changes, its closet becomes IDF 1, and its cable moves to SW-2-01 in the same step, as the 2026-10-03 ruling says a closet change does.
- **`plot device add` in batches**: several `--at`, `--from` JSON or CSV; one bad row writes nothing and names its row.
- **TypeScript cache**: keyed on a hash of the file's text, in a folder per Node version.
- **Selection bar**: "Selecting AMP-1-01" with Move to Sheet, Duplicate, Send to closet, Typical and Delete, at 1440 x 900.
- **Minimap in Viewport mode**: a click leaves the desk's scroll where it was (542, 403 before and after).
- **Arc on U**: typing U puts Arc first in the command line and Enter arms it, as every tool letter works; no other command uses U.
- **No Esri**: `pdftotext` and `strings` of the 19-page set find none.
- **Words**: about 40 new app strings since audit 5 read. Two fixed (fix 3); the rest are active and plain.

## Rulings that contradict each other

- **Move to Sheet "keeps the landing" against "a Device sent to another closet takes its cable"**: they do not meet. Move to Sheet keeps the closet and landing; only Renumber changes the floor, and then the closet ruling moves the cable. BUGHUNT-8 says the closet card's Send to moves the cable "as its own step"; Renumber now does it inside its own step. The later ruling (closet change carries the cable) is what the code does. No change.
- **"Only the AC62 and AC43 warn" against the AC41's AUX chain**: still agree; a fifth PIM on the AUX warns as on the AC42's Door 1.
- No other dated rulings disagree where they meet.

## Left open, with a recommendation

1. **Fixed (2026-10-04, `test/audit-6-left.test.ts`).** The wall layout's stand-in amplifier now takes the next free AMP tag (AMP-1-02 beside a real AMP-1-01), and a zone past the channels drops off its amplifier: the wall layout's Terminations box reads "AMP-1-01 (NQ-A4060-G2): SPK-1-01 thru SPK-1-02" and a plain row "No amplifier channel: SPK-1-03" (as a door with no port says "No port"), no stand-in feeds it, and the paging riser's zone box ends "no amplifier channel" with no line to the amplifier. Was: **The riser and wall layout still home a zone past the channels to its amplifier.** The paging riser's Terminations box reads "AMP-1-01 (NQ-A4060-G2): SPK-1-01 thru SPK-1-03" while the cable schedule (fix 1) gives SPK-1-03 no channel. Dropping it there makes the wall layout add its stand-in closet amplifier for unfed speakers, also tagged AMP-1-01, which is worse. Recommend: leave the riser as is while the Issue warning stands, or give the stand-in amplifier its own tag first, then drop the zone.
2. **Fixed (2026-10-04, `test/audit-6-left.test.ts`).** `plot patching apply <job> [--keep mine|excel] [--block TAG=Block ...]` applies the job's Excel as the desk's Apply does, with its words ("Imported from Excel. Updated 1 Device.", "Plot and Excel disagree on 1 cell ..."), the applied workbook in the backups as `applied-<time> ...xlsx`, and the job's Excel written again from the job. In `docs/agents/plot-for-agents.md` and the plot skill. Was: **No command-line way to apply the job's Excel.** `plot` says "apply the job's Excel in the Patching Schedule" when it keeps his workbook; an agent cannot do that step. Recommend `plot patching apply <job>` with the same review words.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`, after the last code change: 256 files passed, 3 skipped (env-gated); 3060 tests passed, 3 skipped, 0 failed. New: `test/decisions-audit-6.test.ts` (6) and `test/bughunt-9-left.test.ts` (8).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (34 files, 13.05 MB).

## How it was checked

- Read `AGENTS.md`, `writing-rules.md`, the end of `typicals-decisions.md`, BUGHUNT-8, BUGHUNT-9 and DECISIONS-AUDIT-5; read `git diff d801e23..af8f183 -- src bin` and its new strings.
- A throwaway jobs root under the worktree (`.audit6/root`, deleted after), `plot` only: "Audit Six" with two floors, an MDF and an IDF with a Switch Device each, Verkada CD53 cameras, an AC41 ACP with two A6 doors, two C2 doors and an M4 gateway, a V17 head end, a V18 amplifier on zones "1, 2, 3", and three speakers. Then `closet land-all`, `schedule sheets patching|cable`, `device set --ip`, `device move --sheet`, `device renumber`, `schedule show cable` and `job issue` (19 pages). The PDF went through `pdftotext -layout` and `strings`; H02 and B01 were looked at with `pdftoppm -r 100`.
- The desk at 1440 x 900 on the Vite dev server (port 5196, stopped after): `scripts/decisions-audit-6-look.mjs`.
