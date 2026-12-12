# Panel layouts: report

## What I built

Plot draws Section H from the job. Each ACP Device is a panel. Each door lands on the ACP its new **Panel** field names, or the nearest one. The ACP's **Model** field (AC42, LP1502, MonitorCast, LENS) says what it is; blank lets Plot pick from the doors' typicals.

- **H01:** Board Schedule and Power Supply Schedule (Schneider SEC-H01, H02).
- **H02 on:** one sheet per Panel Type, as SEC-H03: enclosure, lettered boards, supplies, terminal blocks, trough, battery space, key, Termination Schedule, Power Budget, Typical Terminations.
- **Families:** Verkada (closed box, Altronix lock supply for dry locks), Mercury with Altronix supplies, i-PRO in a LifeSafety Power E8M2, LENS (names only, marked "to be confirmed").
- **Panel-side circuit checks** in the Issue dialog: shared 12V AUX overloaded by several doors, no port left, Verkada typical on a Mercury board, supply over budget, Panel field naming no ACP.
- Right panel: Model and type sheet on an ACP; Panel and "Lands on" on door hardware.

Answers to questions 1–7 are in `defaults.md`.

## How I proved it

- Typecheck is clean; all 1,882 tests pass, 9 new.
- In Chromium with a throwaway jobs root I typed AC42 on an ACP with five doors, then checked a reader, H01, H02, Issue and phone width. Screenshots: `shots/desk-*.png`, `shots/phone-h02.png`, `shots/sheet-*.png`.

## What is left

- Mercury terminal names and the Mercury and Altronix sizes and draws are from memory (`check` in `catalog.ts`).
- No Galaxy-style or AMAG layout yet. Mercury stands in for AMAG.
- LENS lands no devices yet.
- Fire alarm tie-in and DIP switches are not in the supply schedule.

## Questions for Isaiah

1. Should a blank ACP Model default to Verkada? I recommend yes, since most EDC jobs use Verkada.
2. Should Mercury jobs use the Altronix Trove2M2? I recommend yes, until you send a real EDC build.
3. Can you send one photo or parts list of a LENS cabinet? I recommend one photo of an open cabinet.
4. Should the usual draws (strike 450 mA, lock 300 mA) stay as starred estimates? I recommend yes, until each typical lists its lock's model.
