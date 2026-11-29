# Plot #580: [Tester] Plot: Import field changes left-out text wraps in a narrow column

Original issue: https://github.com/IsaiahCalvo/Plot/issues/580
State when backfilled: open

## Steps taken

1. Open https://plot-taupe-eight.vercel.app/?nightly=1 (Plot needs no login). Confirm Nightly at the foot of the Menu.
2. Menu > New Project… and create a blank throwaway job (this pass used Pass107 Sendback QA, with pages A01–A03 and B01 only). Do not import a walk first.
3. Menu > Import field changes… and choose a Survey send-back .kvjob whose items sit on pages this job does not have (this pass used pass33-quokka-sendback.kvjob, 2 items).
4. Look at the “Left out” list in the “Field changes from Survey” review.

## What went wrong

The wording was right: “Nothing here can go into this job: all 2 items are on pages it doesn’t have…” (#547 / #549, no regression). “Left out 2” listed Node 1 and Node 2, each as “is on no page of this job, so it is left out.” Nothing was applied.

The left-out lines wrap in a narrow column of about 90 px inside the full-width gray list box, for example:

Node 1 is on no
page of this
job, so it is left
out.

The same pattern for Node 2. The box itself is wide; most of it is empty. The text is fully readable, and Close works.

This is not typography-only clipping. Left-out notes in `src/sheet/field-review.ts` are `<li><span class="ir-why">…</span></li>` with no `fr-li` class. They inherit the Excel import-review grid in `src/styles/workflow.css`:

`.ir-rows li { display: grid; grid-template-columns: 88px minmax(0, 1fr) auto; … }`

The whole sentence lands in the 88 px first column, and the other two columns stay empty. Accepted field-change rows override this with `.ir-rows li.fr-li { display: block; }` and use the full width. Walk-import rows have a similar full-width override (`.wr-li`). No open issue covers this layout.

## What it should do

Left-out item text uses the full width of the list box, the way an accepted change row does (“Move Node 2 …” in the same dialog on Pass 84).

These files were stored only on the shared tester/Lens machine and are now on the `qa-evidence` branch so any agent or machine with repo access can see them.

## Recapture review

This Pass 107 shot shows the Field changes from Survey dialog with the two left-out notes wrapping tightly on the left of the list box. Address bar is plot-taupe-eight.vercel.app (no secrets).
