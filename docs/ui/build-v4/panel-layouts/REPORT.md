# Panel layouts: report

## What I built

Plot now draws Section H from the job. Every ACP Device is a panel. Each door (a Door Schedule row) lands on the ACP its new **Panel** field names, or on the nearest ACP. The ACP's **Model** field says what the panel is: AC12, AC42, AC62, LP1502, MonitorCast or LENS. If it's blank, Plot picks from the doors' typicals.

- **H01 Access Control Board Schedule:** every door's enclosure, panel type, board position, port, typical and lock power, then a Power Supply Schedule (Schneider SEC-H01 and H02).
- **H02 and on, Panel Type A, B…:** one sheet per type, as SEC-H03. It has the enclosure at real proportions, lettered board slots, supplies, terminal blocks, wire trough, the hatched battery space, a numbered Components key, a Termination Schedule, a Power Budget and a Typical Terminations picture.
- **Families:** Verkada (closed AC12, AC42 or AC62 box, plus an Altronix lock supply for dry locks), Mercury boards with Altronix supplies, i-PRO MonitorCast in a LifeSafety Power E8M2 (door view past six boards), and LENS (names only, marked "to be confirmed" on the drawing).
- **Circuit checks on the panel side:** each door's typical is re-landed on its real port and rated by the real board. The Issue dialog lists the findings: a shared 12V AUX overloaded by several doors, no port left, a Verkada typical on a Mercury board, a supply over budget, a Panel field naming no ACP.
- The right panel shows Model, what Plot built and the type's sheet for an ACP. For door hardware it shows Panel and "Lands on".

Answers to questions 1–7 are in `defaults.md`.

## How I proved it

- `npx tsc --noEmit` is clean. `npx vitest run --maxWorkers=1` passes all 1,882 tests, 9 of them new in `test/panel-layouts.test.ts`.
- I opened a job in Chromium with a throwaway jobs root. I selected the ACP, typed AC42 with five doors on it, checked a reader, H01, H02 and Issue, then did the same at phone width. Screenshots are in `shots/`: `desk-*.png`, `phone-h02.png`, and `sheet-verkada-type.png`, `sheet-mercury-type.png`, `sheet-ipro-type.png`, `sheet-lens-type.png`, `sheet-mercury-schedule.png`.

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
