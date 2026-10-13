# Right rail follow-up, before and after (2026-10-07)

Bughunt 21 built a job only through the new right rail and found five slow or hidden spots (`docs/ui/build-v4/BUGHUNT-21.md`, "The new rail"). Each is fixed here. Pictures are from the Sample School test site at 1366 x 768. Rulings: `docs/spec/v2/typicals-decisions.md`, "Right rail follow-up".

Tests: `test/rail-followup.test.ts` (9), and `npm run test:rail`, which now walks two more states (three pole cameras, a pole camera with its Typical set by hand) and two more desk checks (`scripts/lib/rail-followup-doors.mjs`).

## 1. One Typical for several Devices

- Before (`1-three-poles-before.png`): three pole cameras picked show Layer, Renumber and Align only. Setting a Typical took one pick each.
- After (`1-three-poles-after.png`): Devices of one Category get one "Typical and cable" section with their count. A change goes on all of them in one undo step. A value they do not share reads "Mixed".
- Code: `selection-panel.ts multiBody`, `typical-fields.ts deviceLinksSection`, `rail-typical.ts oneKindPick`, `group-cable.ts`.

## 2. Library Typicals in the rail's list

- Before: the list held only the job's Typicals. N13 (pole camera on fiber) had to come in from the Typicals panel first.
- After (`2-library-n13-set-after.png`): the list ends with "From the EDC library (adds it to this job)", the library's Typicals for this kind that the job lacks. Picking N13 copies it in and sets it on the pick, one undo step (`copyLibraryTypical` with `deviceIds`).

## 3. A pole camera's Typical stays in the rail

- Before (`3-pole-by-hand-before.png`): with its Typical set by hand, Typical and cable moved into More by 2 px.
- After (`3-pole-by-hand-after.png`): "Show cones" sits beside Reach, which gives back 34 px. `test:rail` reads 663 of 679 px with nothing in More.

## 4. Search finds a Device by its tag

- Before (`4-search-before.png`): "C-1-21" read "No action by that name".
- After (`4-search-after.png`, `4-found-after.png`): the tag is the first row. Enter opens B02, picks C-1-21 and zooms to it. A closet is found by its name ("MDF").
- Code: `shell/find-commands.ts`, `command-registry.ts registerFinder`, `main.ts showCloset`.

## 5. Shift-click under a corner handle

- Setup (`5-setup.png`): C-1-01 and C-1-03 picked, WAP-1-01 under the pick's lower-right handle.
- Before (`5-shift-click-before.png`): Shift-click on WAP-1-01 grabbed the handle; the pick stayed at two.
- After (`5-shift-click-after.png`): WAP-1-01 joins the pick. A plain press-drag on the handle still scales the pick (`desk-tools.ts`).
