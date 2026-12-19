# Decisions audit 4: the rulings of 2026-10-02 and 2026-10-03, against the code since audit 3

Run 2026-10-03 on `claude/gallant-brahmagupta-12ilw6` at d9df812, the same way as `DECISIONS-AUDIT-3.md`. Audits 2 and 3 were read first; nothing below repeats them. Scope: the 24 commits after audit 3 (aea3830..d9df812): the one By EDC / By others setting, Renumber Typicals and the library-code lookup, the closet tag size, `plot job new --systems/--job-number`, Schneider round 3 (bubble sizing, H-view supply boxes, split single details), bughunt 5 and its left items (long-tag warning, callout W,H, sample-job Block defaults, map picture file name), and the firm rulings named for this audit.

## Summary

| Status | Count |
|---|---|
| Rulings checked | 21 |
| Built as ruled | 15 |
| Fixed in this audit | 6 |
| Left open | 2, both fixed on 2026-10-03 (below) |

## What I fixed

Each fix has a test in `test/decisions-audit-4.test.ts` (9 tests).

1. **PIM400 on a Verkada AC62 or AC43 said nothing for a C2 door.** The message only looked at M4 gateways and C1 locks. A C2 door draws its own PIM400-485 and lands it on a reader port, so a job with C2 doors and no M4 put the PIM on an AC62 with no word. The check now counts every landing that draws a PIM, names it ("the PIM at door 103"), and warns only on the AC62 and AC43, as ruled, rather than on "anything but AC12, AC41, AC42". An AC12 or AC42 still takes it with no message. The C2 and M4 notes now say "the AC43 and AC62 take no wireless locks" (they named only the AC62). `panel-layout/check.ts`, `panel-layout/wireless.ts` (`VERKADA_NO_WIRELESS`, `hasPim`), `presets/door-wireless-pim.ts`, `presets/gateway-pim.ts`.
2. **A Mercury-made reader on a Verkada port printed "Not landed" on every wire.** A2 (Wiegand, L5) on an AC43 showed 12 "Not landed" rows on H02. The Verkada port's terminals were in the catalog (D0 D1 RLED GLED, no buzzer) but nothing mapped to them. Now L5 lands on D0, D1, GLED, RLED, + and −; L1 on A, B, + and −; L3 on DPI and GND (DPI); L2's REX pair on REX1 and GND (REX1). Verkada's own typicals keep their named landings. `panel-layout/terminals.ts` (`verkada`). Rendered H02 before and after.
3. **`plot job new --job-number` with no value printed "true".** The bare flag was stored as the string "true", so the title block read "Job Number: true", against decision 7 (it prints only when typed). `--systems` did the same on every Sheet. A bare flag is now refused: "Give --job-number a value (like 24-118), or leave it out". `agent/args.ts` (`words`), `agent/commands-job.ts`.
4. **`plot job issue` left out the Typical number gaps, and `plot` had no Renumber Typicals.** The desk's Issue lists "N Typicals skip numbers ..." with its button; the command line, whose reply is meant to list what Issue shows, did not, and an agent could renumber only through raw `act` JSON. `job issue` now lists each gap, and `plot typical renumber <job>` runs Renumber Typicals as one undo step (it says so plainly when nothing skips). `plot-for-agents.md` lists it.
5. **An old map picture could still print "(Esri)".** Bughunt 5 fixed new file names, but a map placed before that keeps "Map, Aerial photo (Esri).jpg" in the job, and a set that cannot draw the Underlay prints that name in its box. The printed name now drops "(Esri)" (`printedUnderlayName` in `map-sources.ts`, used by `print.ts`). Issued PDFs hold no other Esri word: `pdftotext` and `strings` of both audit sets find none, and the PDF has no metadata stream. The map picture is redrawn through a canvas, so it carries no EXIF credit.
6. **Words (writing rules).** The Renumber toast "Typicals renumbered from 1 in each family" (passive) reads "Each family now numbers from 1". The closet tag toast "Closet tag on the plan. Drag it into the room." reads "The closet tag is in the middle of the plan. Drag it into the room."

## Built as ruled (checked, no change)

- **PIM cable is one cable, L6** ("18/2 + 22/2 twisted pair, shielded", no part number), on C2 and M4; card readers keep **L1** (Remee 725936). Legend and parts list agree.
- **Parts list maker blank, not "Any"**, for a cable with no part number (L6 row: Manufacturer "").
- **Verkada port terminals** D0 D1 RLED GLED in the catalog (no BZR); now used (fix 2).
- **One By EDC / By others setting**: Sample School's closets print "SW (by others)" on the riser, "(by others)" on G02's rack and the parts list's switch row.
- **Renumber Typicals and the library code**: after renumbering, `device add --typical N14` and `--typical A6` find the job's renumbered copies; Devices keep their Typicals.
- **Closet tag**: 1.5 times the Tags size (13.5 pt on 9 pt tags), `closet-spot.ts`.
- **`job new --systems --job-number`**: both print on every Sheet; leaving them out prints no job number.
- **Long tag**: Issue and `plot check` warn, never stop; the words stay inside the ring (looked at B01).
- **Sample job Block defaults**: the samples' own A1, N1, W1 stay; the Verkada Blocks take EDC's (N14 and the rest).
- **Gear names** "MDF (120)" on H02 ("Typical for: ACP-1-01 in MDF (120)"), G02 titles and the cable schedule.
- **Riser gateway words**: "To Schlage PIM400-485 Gateways (Typ. of 1):".
- **One paper for the set** (Arch D on both PDFs).

## Left open, with a recommendation (both fixed 2026-10-03)

Tests: `test/audit-4-left.test.ts` (7).

- **Fixed: one name for a switch.** The sample's switches are now its Switch Devices: `make-site-jobs.ts` homes SW-1-01 to the MDF and SW-1-02 to IDF 1 (SW-1-03 to IDF 2 on the two-story job) and ties each closet's switch to its Device, so the riser, G02, the cable schedule, the Patching Schedule and the parts list all say SW-1-01 and SW-1-02. The issued Sample School PDF (24 pages) holds no "SW-MDF" or "SW-IDF". The app could make the same split on a real job: Land all makes "SW-MDF" in a closet with no switch, and a Switch Device placed there later printed as SW-1-01 on the riser while the patching kept SW-MDF. Now that switch ties to the Device and takes its tag, on the next edit and when an old job opens (`adoptSwitchDevices` in `land-all.ts`); a retag carries through. The parts list's switch row reads "Switches (by others)" when the closet's switch is by others, as G02 and the riser say.
- **Fixed: a Verkada model typed on the stock camera.** The Typical stays the Block's (Plot does not switch it). The right panel shows one line under the Typical: "Use the Verkada CD53 Block to give this camera its own Typical, N14." `plot device set ... --model CD53` returns the same line under `hints`. Any Verkada camera model works the same way (`model-hint.ts`).

What the audit said:

- **Sample School names its switch two ways.** The sample places Switch Devices SW-1-01 and SW-1-02, and its patching lands on rack switches "SW-MDF" and "SW-IDF1". The riser draws SW-1-01 beside the "SW (by others)" box, the Patching Schedule says "SW-MDF port 9", and the parts list counts "SW-MDF ... 2". The 2026-10-03 ruling wants G02 and the Patching Schedule to name one switch the same way. Recommendation: in `scripts/demo/make-site-jobs.ts`, land the sample's cables on the Switch Devices (or drop the Devices), so every page names one switch. It is sample data, not app code, so I left it.
- **A stock C camera given `--model CD53` keeps N1.** The ruling gives each Verkada Block its own Typical; the stock C keeps Schneider's N1. Typing a Verkada model on a stock C does not move it to N14. Recommendation: ask whether a typed Model should pick the matching Verkada Typical; my guess is a one-line hint ("Use the CD53 Block for its own Typical") is enough.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 239 files passed, 3 skipped (env-gated); 2918 tests passed, 3 skipped, 0 failed. New: `test/decisions-audit-4.test.ts` (9).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (34 files, 13.02 MB).

## How it was checked

- Read `typicals-decisions.md` (all dated rulings, closely the 2026-10-02 and 2026-10-03 lines), audits 2 and 3, BUGHUNT-5, `AGENTS.md` and `writing-rules.md`; read `git diff aea3830..HEAD -- src` and about 150 new app strings.
- A throwaway jobs root under the worktree (`.audit4/root`, not committed): the Sample School from `make-site-jobs.ts` issued to 24 pages; an "Audit Four" job made with `plot` only (`job new --systems --job-number`, plan, two closets, Verkada doors, a C2 door, an A2 Wiegand door, an M4 gateway and a C1 lock, cameras incl. N14, a WAP, a 60-letter tag), `check`, `panel show`, `panel set --model`, `schedule show bom`, `act renumberTypicals`, `device add --typical N14/A6`, `job issue` (15 pages). Each PDF went through `pdftotext -layout`, `strings` and `pdftoppm -r 100`; I looked at B01, C01, H02 and L02.
