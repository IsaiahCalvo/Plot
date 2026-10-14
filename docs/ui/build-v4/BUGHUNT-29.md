# Bughunt 29: bughunt 28's left list, then a revision of the Sample School

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 28's "Left" list (items 1 to 4; the panic-bar exit, elevator Typicals and the stacked IDF drawing were left alone, as they wait on Isaiah). Part 2 takes the Sample School through the kind of revision an estimator makes after the submittal: a second floor of devices with its own IDF, IDF 1 moved to another room, a door changed to another Typical and a Typical's note edited, two cameras marked Existing, an access point marked Remove, a camera marked Relocate, revision 1 recorded, a cloud with its delta drawn, then the revised set issued and every page read against the Schneider guide (`docs/design/schneider-guide/`), with the revision marks and the title block's revision block up close. Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 29"), and Isaiah may overrule it.

How: the Sample School came from `scripts/demo/make-site-jobs.ts` into a throwaway jobs root inside the worktree (deleted after); `plot` made revision 1's edits; the desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-29-desk.mjs`, one step per run). The issued set (28 pages) was read with `pdftotext` and every page drawn with `pdftoppm`; A03, B01, B03, C01, G04, G07, G08 and I01 looked at up close. Bughunt 28's campus (`scripts/bughunt-28-job.ts`) was rebuilt for Part 1.

Tests: `test/bughunt-29.test.ts` (7). Each fails before its fix and passes after.

## Part 1: bughunt 28's left list

1. **General note 3 pointed every campus plan at C01 (Low). Fixed.** On a campus, a building's plan now says "See C02 for closets, backbones and head-end equipment.", its own building's riser page (by its floor when a building runs to two riser pages). The site plan, with no building, keeps C01. The note knows its Sheet on the desk, in the PDF, in the Notes pane and in `plot notes` (`note-refs.ts`).
2. **A copied site plan with no closet tag runs its Devices to the MDF (Low). Kept, words fixed.** Issue says "Cables C-01-15, IC-01-07 on B04 print no length on the Cable Schedule. B04 shows no home run and no tag for MDF (114) ...", which names the closet and the fix. Plot can't tell which closet a copied area belongs to, so the copy is left as is. The outdoor-cable warning said "Guard Booth in Guard Booth"; a closet named for its building now says it once (`indoor-outdoor.ts`).
3. **Duplicate's copied doors kept their numbers, so I01 listed G1 and GATE twice (Low). Fixed.** Issue warns "CR-1-04 and CR-1-05 sit on two doors numbered G1, so the schedules can't tell them apart. Give each door its own number.", with Show me on the copy. An in and an out reader on one door do not warn (`issue-checks.ts sameDoors`, `print-ui.ts`).
4. **"SW-Guard Booth" hung on a leader beside the rack (Low). Fixed.** A bar name that will not fit even small keeps its tag in the bar, "SW-Guard Booth (by others)"; the key bubble names the product as for every other switch (`typical-gen/net-rack.ts shortBarLabel`).

## Part 2: a revision of the Sample School

What `plot` did: `sheet add` B03 Second Floor Plan with the upper floor plan; `closet add` IDF 2 (210) and its tag; four cameras, four access points and door 201 on B03; `closet land-all`; IDF 1 moved to room 112 and its tag put on B01; SW-1-02 moved beside it; CR-1-03 given Typical A5; N1's note edited; C-1-14 and C-1-15 Existing, WAP-1-13 Remove, C-1-16 Relocate; `front revision` 1 "Second floor added". The desk drew the cloud and issued revision 2.

### Found and fixed

1. **Revision 0's X moved to the wrong pages when Plot added a page (High).** IDF 2 put a third wall layout at G04 and pushed the Cable Schedules to G05 and G06 and the Bill of Materials to G07. The issue kept its Sheet ids, so the Drawing List marked G04, the new wall layout, as issued at revision 0, and its title block listed "0 Submittal"; the Bill of Materials lost its revision 0 X and row. An issue's Sheets now follow Plot's pages when they renumber; a page Plot no longer draws leaves the issue, as a deleted Sheet does (`model.ts issuesFollowPages`).
2. **Putting IDF 1's tag on the plan sent the whole floor to IDF 1 (Medium).** The Sample School shows the MDF only by the end of its "TO MDF" home run. Once IDF 1's tag went on B01, the nearest-closet rule counted only tags, so ACP-1-01 (in the MDF), the main entry door and every camera homed to IDF 1, and C01 drew the access panel in IDF 1. A home run's end now counts as its closet's place once a tag is on the Sheet; C01 draws ACP-1-01 in the MDF again (`closet-homes.ts nearestShown`).
3. **A cloud drawn before Issue records the revision says the old number (Medium).** A cloud takes its Sheet's newest row (bughunt 10), so in the desk's own order (edit, cloud, Issue with Record) the change went out under revision 2 with a delta saying 1. While Issue records, it now says "A cloud on B03 says revision 1, which already went out. If it marks a change in revision 2, set its Revision to 2. Else take it off.", with Show me; the words follow the Revision you type, and nothing shows with Record off (`cloud-delta.ts cloudsFromPastIssues`, `print-issue-record.ts`).

### Tried and held up

- **Revision block:** each title block lists only the issues it went out on: B03, G04 and G08 show 1 alone, the rest 0 and 1; the Drawing List clouds the newest column with its delta; the Revision Log reads 0 and 1 with "Reflects Changes Up To".
- **Existing, Remove, Relocate:** B01 screens C-1-14 and C-1-15, crosses WAP-1-13 and dashes C-1-16's old spot with a leader; N01 marks "(Existing)"; G08 Demolition List lists WAP-1-13; the Bill of Materials counts 4 Q1 (7 less the two existing and the relocated), lists C-1-16 under Relocate, and 17 W1 (14 less one removed, plus four).
- **Changed Typical:** CR-1-03 on A5 prints as A2 on B01, I01 and the Bill of Materials; its cable tags keep their labels, so Issue lists no re-label.
- **Cloud and delta:** the Cloud tool takes revision 1 on B03, the delta prints at its lower right; Ctrl Z, Ctrl Shift Z hold on disk; a reload keeps it.
- **Issue on the desk:** Issue PDF with Record writes "Sample School Addition Rev 2.pdf" and revision 2 on 28 Sheets; Ctrl Z takes the record off, Ctrl Shift Z puts it back.
- **Rename and reopen:** renaming from Search renames the PLT and the Patching Schedule xlsx; a reload opens the job by the new name.
- **Phone width (390 x 844):** A01, A03, B01, B03, C01, G04, G07, G08, I01, L01 and N01 with no sideways scroll; the Issue dialog whole, its Revision clouds group included.

## Left, with a recommendation

1. **Moving a closet leaves its drawn home run where it was (Medium).** IDF 1's tag moved to room 112, but the Sample School's "TO IDF 1" home run still ends at room 110, and its cables measure to there. Recommend: when a closet's tag moves, Issue warns that a home run to it ends away from its tag, with Show me.
2. **A new floor's Sheet lands after the site plan (Low).** `sheet add` put Second Floor Plan at B03, after B02 Site Plan. Recommend: leave it; Move Sheet puts it where he wants.
3. **The Issue dialog's file name hint and Description keep the default number (Low).** Typing Revision 3 leaves "like Job Rev 2.pdf" and "Revision 2". Recommend: both follow the typed number unless he typed a Description.
4. **The Sample School issues with a warning of its own (Low).** L01's A1 keeps Schneider's "Fail-secure lock allows free egress and no ingress." beside a fail-safe lock (UI audit 13 ruled it prints as written). Recommend: leave it; it shows the check working.
5. **Bughunt 27's panic-bar exit, elevator cab reader and camera, stacked IDF door cables:** stand as they were.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended), `src/sheet/print-ui.ts` (one line in the Show me list, one prompt field). UI audit 30's door Layer row and opening right-click words were not touched.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 408 files passed, 3 skipped; 4,174 tests passed, 3 skipped.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.84 MB).
