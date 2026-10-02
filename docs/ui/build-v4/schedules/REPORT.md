# Schedules: report

## What I built

- **Five new schedules**, rebuilt from the model each time: Access Point (door hardware and access), Camera, Cable, AV and Paging, and Device Count and BOM. Code: `src/document/set-schedules/`.
- **Schneider's columns.** Access matches SEC-I02, grouped by panel. Camera matches SEC-N01, plus lens, heading, purpose and reach from the view cones. AV matches SEC-K01, plus tap and IP. Study: `docs/reference/schneider/study/schedules.md`. No Schneider set has a cable schedule or BOM.
- **Cables.** A composite L opens into L1 to L4. Each run takes its tag (CR-D-01-01), home and terminals from the Typical.
- **Sync check.** Each card shows one line, like "Matches the plan." or "Out of step: C-1-02's bubble says (2)A1, but its Typical N1 runs A1." Click it to find that Device.
- **Printed Sheets.** "Put on Sheets" adds I, N, K and G Sheets that update with every edit and print in the PDF.
- **Excel.** Export .xlsx and Copy as text on every card. The camera grid gains lens, switch and IP columns.

## How I proved it

- `npx tsc` is clean. `npx vitest run --maxWorkers=1` passes all 137 files and 1890 tests, including 18 new ones in `test/set-schedules.test.ts`.
- With a throwaway jobs root I opened every card, put all five on Sheets, issued the PDF and read the pages. I also tried a retitle, a duplicate and a delete.
- Screenshots: `shots/desk-01-schedules-list.png`, `shots/desk-02-card-*.png`, `shots/desk-03-*.png`, `shots/pdf-I01-access.png`, `shots/pdf-N01-camera.png`, `shots/phone-03-access-sheet.png`.

## What is left

- No pathway model exists yet, so cable runs have no length or route.
- Panel ports and boards don't exist yet. "Termination Enclosure" is the ACP on the same floor.
- The new schedules export only; edits go through the plan, Typicals, or the Camera, Door and Patching grids.
- Schedules stay off the phone, as before.

## Questions for Isaiah

1. Should the cable schedule and BOM print in Section G? I recommend yes, beside Schneider's enclosure schedule.
2. Should a second run of the same cable read C-01-02-2? I recommend yes until you name EDC's rule.
3. Should the camera schedule keep its IP column, which Schneider never prints? I recommend keeping it.
4. Should a door with no ACP on its floor count as out of step? I recommend yes.
