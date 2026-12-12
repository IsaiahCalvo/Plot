# Bughunt 37: one NVR tag per closet, then a renovation's Demolition List across two revisions

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 36's "Left" item 1: every closet with a camera that is not Verkada drew its own "NVR-1". Floor-change renumbering, blank note numbering, a no-maker door on a panel, D01's "Camera", the panic-bar exit, elevator Typicals, the stacked IDF and A1's fail-secure words were left alone. Part 2 takes a part earlier hunts touched least: the Demolition List with Remove and Relocate Devices across two revisions (bughunts 14, 15 and 29 built it and read it once; none issued it twice and changed a removal in between). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 37"), and Isaiah may overrule it.

How: the Sample School came from `scripts/bughunt-32-seed.ts` into a throwaway jobs root inside the worktree (deleted after), with `plot` alone. Revision 0 went out as seeded. Revision 1, "Demolition added": C-1-05, WAP-1-03 and the door CR-1-04 / DC-1-04 marked Remove, C-1-08 marked Relocate with a new spot. Revision 2, "Demolition revised": C-1-05 back to Existing to remain, WAP-1-03 deleted, C-1-12 marked Remove, C-1-08 relocated again. Each issue went through `plot job issue` and was read with `pdftotext` (A03, B01, C01, D01, D02, G pages, H02, I01, N01) against the Schneider guide (`docs/design/schneider-guide/`). Copies of the job tried a removed ACP, a half-removed door (reader only), devices on the site plan and 45 rows of demolition. The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-37-desk.mjs`, one step per run).

Tests: `test/bughunt-37.test.ts` (4). Each fails before its fix and passes after.

## Part 1: bughunt 36's left item 1

1. **Every closet with a non-Verkada camera drew "NVR-1" (Low). Fixed.** The Schneider guide does not settle one NVR per job against one per closet: its riser study shows an NVR box inside a closet "sometimes", with no tag. So each closet's recorder now takes its own number in the job's closet order: the Sample School's G02 reads NVR-1 in the MDF and G03 reads NVR-2 in IDF 1, on the wall layout, the rack elevation and the switch's port list. The gear is unchanged. Logged as a ruling Isaiah may overrule (one NVR in the MDF instead) (`wall-fields/gear.ts nvrTagFor`, `rack-fill.ts`).
   - `test:rebuild` still matches 25 of 25: the rebuilt job numbers its recorders the same way.

## Part 2: the Demolition List across two revisions

### Found and fixed

1. **Marking only a door's reader Remove left its contact as new work (Medium).** The door's cables run on the reader, so CR-1-04 marked Remove took all four door cables (CR, DC, REX, LU) off the Cable Schedule and the door off the Bill of Materials, but DC-1-04 still printed on B01 as new work, and G06 named the reader alone, so the contact and its cable stayed on the wall. Picking just the reader on the plan is how an installer marks a door. Now a reader door's contact, REX and motion take the status you give the reader, in one step and one undo: G06 lists CR-1-04 and DC-1-04. Relocate still moves the reader alone (`model.ts setDeviceStatus`, `door-parts.ts readerDoorParts`).
2. **A removed ACP read "Remove the Device and its cable back to the closet" (Low).** ACP-1-02 stands in IDF 1; it has no cable back to the closet. Gear that stands in a closet (ACP, switch, a paging or LENS head end) now reads "Remove the Device from the closet. Turn it over to the owner." Field Devices keep their words (`set-schedules/demo.ts`).
3. **The Device card said "No ACP on this job yet" for a removed door (Low).** CR-1-04's card, Lands on, on a job with two ACPs. It now reads "None: you marked it Remove" (or Existing to remain) (`sheet/panel-fields.ts`).

### Tried and held up

- **Two revisions on the Drawing List:** G06 Demolition List came in at revision 1 and the Cable Schedule went from two pages to one; A03 marks G06 for revisions 1 and 2 only, and the issued X's stay on the pages that went out (ruling 2026-10-14). G06's title block lists revisions 1 and 2, not 0.
- **Issue's relabel warnings:** revision 2's issue named C-01-12 ("off the Cable Schedule: C-1-12 is now Remove") and each W cable the deleted WAP renumbered ("W-01-04 is now W-01-03 (WAP-1-03). Its cable carries the old label from revision 1, so put a new one on."). They clear once revision 2 is recorded.
- **Switch ports:** every camera and WAP kept its switch port across revisions 0 to 2; C-1-05 and C-1-12 let theirs go.
- **Relocate twice:** C-1-08 keeps its first old spot, dashed with a leader, and stays under the Bill of Materials' Relocate group.
- **The status marks:** the Legend's Device Status rows, "(Existing)" on N01, "D-1-04 (Remove)" on I01, a site-plan camera's row reading "Site" and B02, 45 rows on one G page.
- **The desk:** the Device card's Status set to Remove on CR-1-04 takes DC-1-04 along; one Ctrl+Z brings both back and Ctrl+Shift+Z marks both again. G07 (the desk's job had no revision yet) at 1440 x 900 and 390 x 844: no sideways scroll, no console errors.

## Left, with a recommendation

1. **Removing a door moves another door's panel port after the set went out (Medium).** In revision 1, D-1-04's removal freed LP1502 Reader 2 on ACP-1-01, so the Main Entry moved there from MR52 Reader 1, the MR52 left the panel and H03 "Panel Type B" appeared. Good before the first issue (one board fewer), but an installer who wired revision 0 now rewires. Recommend: after an issue, doors keep the ports that went out, as door numbers already do, and Issue names any door that moves.
2. **A door half-removed in an older job stays half-removed (Low).** A job saved before this fix, or a contact marked New by itself afterwards, still has CR-1-04 Remove and DC-1-04 New. Recommend: an Issue line, "DC-1-04 is New, but its reader CR-1-04 is Remove, so its cable is gone. Mark DC-1-04 Remove too, or CR-1-04 New."
3. **A deleted Device drops off the Demolition List without a trace (Low).** WAP-1-03 went out for removal in revision 1, was deleted in revision 2, and G06 just lost its row. Recommend: leave it; deleting is his choice, and Issue already names the renumbered labels.
4. **Repeated rack tags (Low).** PP-1, FE-1, PDU-1 and UPS-1 repeat in every closet as NVR-1 did, while racks, switches and panels are numbered by floor (RACK-1-02, SW-1-02). Recommend: ask Isaiah whether EDC labels rack gear per closet; if not, number them as NVR is now.
5. **Bughunt 35's and 36's other left items** (floor-change renumbering, blank note numbering, a no-maker door on a panel, D01's "Camera", the panic-bar exit, elevator Typicals, the stacked IDF, A1's fail-secure words): stand as they were.

## Overlaps

UI audit 39 (the File drawer behind dialogs on phones, a fresh UI pass) and control sweep 7 ran beside this hunt. This hunt stayed out of their areas. UI audit 40 merged during the hunt. Shared: `docs/spec/v2/typicals-decisions.md` (sections appended; the merge kept both).

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 431 files passed, 3 skipped; 4,311 tests passed, 3 skipped (after merging UI audit 40).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match, after the NVR fix and again after the Demolition fixes.
- `npm run site:build`: built (37 files, 13.87 MB).
