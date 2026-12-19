# Panel layouts: Plot's defaults for questions 1–7

The open questions in `docs/reference/products/panel-layouts.md`, answered with the default Plot now builds. Each one is a recommendation for Isaiah to confirm, not his decision yet.

1. **Verkada inside or closed box?** Closed box. Plot draws each AC12, AC42 or AC62 as Verkada's outline with its battery in the bottom and the position letter. It adds an Altronix lock power supply beside it only when a door's lock goes "To Lock Power Supply".
2. **i-PRO parts.** The Altronix Trove2 kit i-PRO sells for MonitorCast (T2MK7F8MC: eFlow104NB with ACM8 lock outputs, VR6 with PDS8 board outputs, two 12 V 12 Ah batteries), as EDC's South Amboy calculator buys it (2026-11-03), with MonitorCast MC-LP1502 plus MC-MR52 boards. A Model naming LifeSafety Power still gives the E8M2 with FPO250 (locks) and FPO150 (boards). Mercury jobs use an Altronix Trove2M2 with an AL600ULACM lock supply and an AL400ULPD8 board supply.
3. **LENS.** Names only, dashed, with "To be confirmed" on the drawing, until EDC sends one photo or parts list.
4. **Door view.** Only when the boards outgrow the main backplate (more than six on an E8M2). Otherwise one view.
5. **Termination table.** Yes for Verkada, Mercury and i-PRO: position, board, door, port, typical, cables, lock power. LENS has none yet.
6. **Panel types.** Yes. Panels with the same family, enclosure, boards, supplies and batteries share one type letter and a "Typical for" list.
7. **Terminal wiring picture.** Yes, one "Typical Terminations" picture per door typical on the panel, built from the typical's own cable colours and the board's terminal names.

## Other defaults

- A door lands on the ACP its Panel field names, else the nearest ACP on the same plan, else one on the same floor.
- A blank ACP Model: Verkada when the doors' typicals are Verkada, else Mercury. Verkada picks an AC42 up to four doors and AC62s past that.
- Parts with no published draw use a usual figure (strike 450 mA, lock 300 mA, maglock 500 mA, reader 150 mA at 12 VDC), marked with a star.
- Mercury and Altronix sizes and draws marked `check` in `src/document/panel-layout/catalog.ts` are from memory of the makers' sheets, not a file in the repo.
