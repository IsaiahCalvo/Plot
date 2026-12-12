# Bughunt 35: bughunt 34's left items 2 and 3, then cable lengths after editing home runs

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 34's "Left" list, items 2 (a typo in Set scale goes through with no word) and 3 ("1,200'" is refused). Item 1 (a floor change renumbers Devices, Isaiah decides) and item 4 were left alone, as were blank note numbering, a no-maker door on a panel, D01's "Camera", the panic-bar exit, elevator Typicals, the stacked IDF and A1's fail-secure words. Part 2 takes a part earlier hunts touched least: cable lengths and their checks after editing home runs (only bughunts 14 and 26 named the Bill of Materials, and none edited a home run and read the lengths back). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 35"), and Isaiah may overrule it.

How: the Sample School came from `scripts/bughunt-32-seed.ts` into a throwaway jobs root inside the worktree (deleted after). Its B01 home run to IDF 1 was rerouted, retyped and put back with `plot pathway edit`, `plot undo` and `plot redo`; rounding went through up, up-tenth and nearest (`plot schedule rounding`); the job was renamed and reopened. G04 and G06 came from `plot schedule show` and `plot page render`, read with `pdftotext` and against `schedule-cable.md`. A new job, "Maple Clinic", took the demo floor plan with Fit the page. The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-35-desk.mjs`, one step per run; bughunt 34's steps run there too).

Tests: `test/bughunt-35.test.ts` (10). Each fails before its fix and passes after, except "says nothing when the typed length is within a tenth of the note", which guards against a false warning.

## Part 1: bughunt 34's left list

1. **A typo in Set scale went through with no word (Low). Fixed.** Plot now keeps the scale a PDF page prints ("SCALE: 1/4" = 1'-0"") with the floor plan when it is placed, even with Fit the page. The Calibrate card says what that note makes the line, under the scale it computes: "The plan says 1/4" = 1'-0", so this line is about 120'." The line turns amber when the typed length is more than a tenth off. Issue warns, with Show me: "B01's floor plan says 1/4" = 1'-0", which makes the line you set the scale on about 120', not 10'. Set the scale again." Typing 120'-0" and snapping to 3/32" = 1'-0" gives no warning. A plan placed before this keeps no note, so it is checked only once it is placed again (`underlay.ts printed`, `printed-check.ts`, `calibrate-form.ts`, `issue-checks.ts scaleOffPlan`; the command line's `plot sheet plan` keeps the note too).
2. **"1,200'" was refused in Set scale (Low). Fixed.** A comma before exactly three digits now reads as a thousands mark, in Set scale, the Distance pill and the wall fields: on the desk 1,200' previews 1" = 106'-8". "1,5'" is still refused (`dimension-format.ts thousandsCommas`).

## Part 2: cable lengths after editing home runs

### Found and fixed

1. **A cable's limit was checked on the route alone, not the length G04 prints (Medium).** CR-1-06 is homed to IDF 1 and its panel hangs in the MDF, so G04 adds the backbone leg: with a longer home run it printed 397 ft, while Issue said "CR-1-06 on B01 runs 259 ft ... 9 ft over" and the Device card said "259 ft · 9 ft over". A run of 338 ft on a 250 ft reader cable said nothing at all. The limit check now reads G04's own length (the backbone leg, or a length typed on the run), and the Device card shows that length when it is over: "CR-1-06 on B01 runs 397 ft. A card reader on 22 AWG stops at 250 ft, so it is 147 ft over." (`max-run.ts runsOverOn`, `pathway-panel.ts lengthValue`).
2. **An estimate along a home run never warned (Medium).** Bughunt 21 checked estimates marked "no route drawn" only. A Device near a home run that does not serve it gets "Estimate: home run to IDF 1", and after the reroute WAP-1-01 printed 380 ft of CAT 6 on the Cable Schedule with no warning. The stock Sample School already prints CR-D-01-02 at 270 ft on a 250 ft reader cable. Every estimate is checked now: "W-01-01 (WAP-1-01) on B01 is about 380 ft by Plot's estimate. CAT 6 stops at 295 ft. Draw its route to measure it, or send WAP-1-01 to a nearer closet." (`max-run.ts estimatesOver`).
3. **A typo in a home run's To dropped cable silently (Medium).** The pathway's To is a typed field ("IDF-1"). Typing "IDF 2" in a job with no IDF 2 cut CR-1-06's four cables from 164 ft to 26 ft on G04 and took 138 ft off each door cable on the Bill of Materials, with no warning. Issue now says, with Show me: "A home run on B01 goes to "IDF 2", and no closet has that name, so its cables measure only to where it ends. Type a closet's name in its To field." "idf-1" still matches IDF 1, and a job with no closets gets no warning (`issue-checks.ts runNoCloset`).

### Tried and held up

- **Rounding:** with the route moved to 137.3 ft, up and up-tenth print 138 ft and nearest prints 137 ft; G04's lengths add up to the Bill of Materials' feet for every cable code in each mode.
- **Rename:** renaming IDF 1 to IDF 1A carries every home run's To with it; G04 reads "Home run to IDF 1A, backbone to MDF" at the same lengths. A job rename keeps the rounding.
- **Undo and redo:** each `plot pathway edit` and rounding change goes back and comes again, and the lengths follow.
- **The printed pages:** G06's Cables group reads "36 runs, 35 measured: 6,555 ft (1 on backbones)" and the door cables in full; D01's rows sit under "MDF (120), switch by others" in port order.
- **The desk:** the Calibrate card's note at 1440 x 900 and 390 x 844, the Issue dialog's new warnings and their Show me, with no sideways scroll and no console errors.

## Left, with a recommendation

1. **The Sample Schools no longer issue clean (Low).** With every estimate checked, both samples warn that CR-D-01-02 (CR-1-02) is about 270 ft on a 250 ft reader cable. The warning is true: the reader is far from the MDF and has no drawn route. `test/bughunt-1-left.test.ts` now allows this one warning, as it allows A1's fail-secure flag. Recommend: draw CR-1-02's route in the samples, or land it on a panel nearer the door, so they issue clean again.
2. **The Bill of Materials leaves a backbone cable unmeasured when no length is typed on it (Low).** G06 reads "36 runs, 35 measured" for A1 although Plot measures the IDF 1 to MDF leg for the door cables on that same backbone. Recommend: count a backbone with no typed length at the length Plot measures for the leg, with slack, rounded the job's way.
3. **Show me on the "goes to IDF 2" warning opens B01 but does not pick the home run (Low).** Recommend: pick the pathway, so its To field is in the rail.
4. **Bughunt 34's left items 1 and 4:** stand as they were.

## Overlaps

UI audit 37 ran beside this hunt on History step names and a fresh UI pass; this hunt stayed out of `src/document/history.ts` and the step-name files. Shared: `docs/spec/v2/typicals-decisions.md` (both sections appended; the merge kept both). The merge brought audit 37's changes; none touch printing.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 420 files passed, 1 failed, 3 skipped; 4,267 tests passed, 2 failed, 3 skipped. Both failures were `bughunt-1-left`'s "the reset sample jobs issue clean", which now see CR-D-01-02's true 270 ft warning (Left 1). The test allows that one warning now and passes (7 of 7).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.86 MB).
