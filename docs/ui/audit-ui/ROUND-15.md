# UI and print audit, round 15

2026-10-07, on `claude/gallant-brahmagupta-12ilw6`. Round 14's Left list first, then a fresh pass over the printed set and the desk. Calls marked **made by Claude** are dated 2026-10-07, and Isaiah may overrule them (`docs/spec/v2/typicals-decisions.md`, "UI audit 15").

## How

- **Printed set.** The Sample School issued by the rebuild proof (`plot job issue`, 23 pages on 11x17), rendered with pdftoppm and read with pdftotext against the Schneider guide (`docs/design/schneider-guide/`).
- **Desk.** The built site (`npm run site:build`) at 1440 x 900 and 390 x 844: every schedule page's card. The dev server on a throwaway jobs root in the worktree (deleted after) for New Project with bad names. No page errors; no sideways scroll at 390.
- **Pictures** (`round-15/`): `d*` desk, `p*` print.

## Round 14's Left list

| # | Round 14 said | Now | Where | Picture |
|---|---|---|---|---|
| 1 | L01's fail-secure sentence for A1. | **Waiting on Isaiah.** Unchanged. | | |
| 2 | D01's Description is blank on all 41 rows. | **Fixed.** A blank Description prints the Block in words, as the Legend names it: "C" prints "Camera", "WAP" prints "Wireless Access Point", a Block named "Verkada CD53" prints that. Paper only; the grid and the Excel file keep the blank, so a round trip changes nothing. Schneider prints no patching schedule (`schedule-cable.md`), so nothing there says otherwise. **Made by Claude.** The rebuild proof's reader now splits a Tag from the word beside it (a left-set Description sat nearer the centered Tag header). | `patching-print.ts`, `patching.ts`, `block-words.ts` (`blockPlainName`), `scripts/agent-rebuild/read-facts.mjs` | `p01-d01-description.png` |
| 3 | N01's Ceiling Type is blank for the sample. | **Fixed from the makers' own words.** A ceiling camera on a recessed mount whose maker says it goes into a ceiling tile reads Acoustical: Axis TP3202 ("without having to remove the ceiling tile") and Verkada ACC-MNT-REC-2 (install guide: ceiling up to 50 mm thick, cut with a knife, clamps to the drop ceiling). Pendant cameras (C-1-09, -11, -12) stay blank: a pendant hangs from any ceiling. **Made by Claude.** 17 of the sample's 20 ceiling cameras now fill. | `set-schedules/camera.ts` (`mountCeilingWord`) | `p02-n01-ceiling-type.png` |
| 4 | D01's page card says "Rows 41 Devices" on a page of 25. | **Fixed.** A schedule on two or more pages says "26 of 41 Devices" on D01 and "15 of 41 Devices" on D02 (the site's sample); a one-page schedule still says "23 cameras". Works for every schedule, not just Patching. | `page-sources.ts` | `d03-d01-page-card-26-of-41.png`, `d04-d02-page-card-15-of-41.png` |
| 5 | K01's Cable column runs codes together. | **Fixed.** Every schedule's Cable column now reads "A1, L2, L3, L4, E1, E2", as the Cable Tag column does. The plan bubble, the riser and I01's Device List keep Schneider's unspaced "L,D1". | `set-schedules/table.ts` (`bubbleCableText`) | `p03-k01-cable-18.png` |
| 6 | The round 7 walk's resize check. | **Did not fail.** Passed inside both full vitest runs this round. Nothing to fix. | | |
| 7 | New Project names only the first bad character. | **Fixed.** "Job folder can't use these characters: / : " ?. Windows refuses them in a name." One character reads "can't use /."; a control character reads "a hidden character". **Found on the way:** with both fields bad, the dialog showed the folder's error, then the name's only after a second try. Both now show at once. | `names.ts`, `main.ts` (`createAndSave`) | `d01-new-project-bad-characters.png`, `d02-new-project-bad-characters-390.png` |
| 8 | K01's IC-1-01 carries IC-01-07 beside IC-D-01-07. | **Both right, no change.** They are two cables: the intercom's own A1 (IC-yy-zz) and E1, its relay cable to the lock power supply (IC-D-yy-zz, A9's label rule). Both take its door's number, 07, by the unique cable tags rule. **Made by Claude.** | | `p03-k01-cable-18.png` |
| 9 | C01, O02, G05, K01 page use. | **Note only.** Unchanged: K01 holds one row on a full page; C01's riser fills the top third. Schneider does the same. | | |

## Fresh pass

### Fixed

- **The AV and Paging and LENS schedule cards said "1 device"** in lower case, where every other place says Device. Now "1 Device". `set-schedules/index.ts`.
- **New Project with two bad fields** showed one error per try (above, Left 7).

### Looked at and working

- **D01 and D02** print a word in every Description; Location is the room or blank; headers bold and centered. `p01-d01-description.png`
- **N01** fills Surface, Ceiling Type and Wall Type as the rules say: wall cameras read Wall / N/A, ceiling cameras Ceiling and their ceiling. `p02-n01-ceiling-type.png`
- **K01** Cable and Cable Tag both spaced. `p03-k01-cable-18.png`
- **Page cards** at 1440 and 390: the Rows line fits on one line. No sideways scroll at 390. `d05-d01-390.png`

### Print, against the Schneider guide

- **G04's Length is blank on most rows.** Only the four cameras and four CR-1-06 cables with a drawn home run to IDF 1 get a length; every MDF cable prints none. Pathway is blank on the same rows. Left 2. `p04-g04-lengths.png`
- **CR-1-06's cables end at MDF but measure only to IDF 1.** G04 says Termination Location MDF (120), To ACP-1-01 board A, Pathway "Home run to IDF 1", 26 ft. The riser draws its (1) L off IDF 1 with no L on the backbone to MDF. Either the cable homes to IDF 1 and lands on a board there, or its length and riser line miss the backbone leg. Left 3.
- **N01's Device Description sits on its left rule** with almost no padding, where every other column centers. Left 5.
- **D01's Description mixes kinds of name**: "Camera" for the Block named C, "Verkada CD53" for the Block named that. It is what the Legend shows; renaming a Block (or typing a Description) changes it.

## Overlaps with the other helpers

- **Bug hunt 14** (renovation and cameras only) changed `cameraMounting` the same hour (a pole camera's surface is Pole). This round's merge kept both: Pole reads N/A for both types, and a tile mount still reads Acoustical. Its CR-1-06 and Length findings, if it has them, are the same as Left 2 and 3 here.
- **Control sweep 3**: the page card's Rows line is a read-only fact, not a control; nothing to share. The New Project dialog's Create button now checks both fields before it answers.

## Left, ranked by how much they cost

1. **L01's fail-secure sentence for A1** waits on Isaiah: keep Schneider's words (flagged at Issue) or drop the sentence.
2. **G04 prints no Length for cables with no drawn home run** (most of the sample's MDF cables). Recommend printing the straight-line length to the closet plus slack, marked so it reads as an estimate, or leaving it blank and listing the cables at Issue.
3. **CR-1-06 terminates at MDF but its run stops at IDF 1** (26 ft, and no L on the riser's backbone). Recommend the bug hunt checks whether a home run to a closet with no access panel should carry on over the backbone.
4. **N01's Ceiling Type for pendant cameras** stays blank: no maker says which ceiling a pendant hangs from. Leave for him to type, unless Isaiah lifts the 2026-10-02 rule.
5. **N01's Device Description has no left padding.** Small; recommend the same cell padding as the other left-set columns.
6. **C01, O02, G05 and K01** use little of their pages. Notes, as Schneider does the same.

## Tests and checks

`test/ui-audit-15.test.ts`: the Block's name in a blank Description and a typed one winning; "N of 41 Devices" on each Patching page adding to the total; spaced Cable codes; Acoustical from a tile mount; every refused character named once. `test/document.test.ts`, `set-schedules-model`, `ui-audit-12` and `detach-leftovers` follow the new rules. Gates on the final head: tsc clean; full vitest 342 files passed, 3 skipped (3705 tests), the round 7 walk among them, as in the run before it; `npm run test:walk` 97 steps, 0 failures; `npm run site:build` done; `npm run test:rebuild` 23 of 23. **Found on the way:** the first rebuild proof after the Description change read 12 of 23, because the proof's reader took the new word beside each Tag as part of the Tag and made unplaced twins; its reader now splits them.
