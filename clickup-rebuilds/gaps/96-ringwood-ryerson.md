# Job 96: Ringwood Public Schools, Ryerson MS: one new CVR exit door with QEL on an AC12 (ClickUp 17tn9e9e1rn)

- Job: jobs/Ringwood Ryerson/ ("Ringwood Ryerson Access Control Add-On.pdf"). Built Nov 14 on bf4c8522 from the task text alone (no files on the task; calc, Visio and site audio are local). 8 Pages, job check passes.
- Built: plan-less. MDF by the main office (existing, network by others). ACP-1-01 AC12 in the MDF (A1, 10 ft). D-1-01 on A1 (library A6 retyped: AD34 on ACC-AD-BP, GRI 4460A DPI, REX inside the exit device, Von Duprin QEL9847EO-3-26D), composite 300 ft. 5-year license. BOM rows: backplate, EPT-10-26D, 500 ft composite roll.

1. OPEN No Verkada door Typical for an electrified exit device with latch retraction, although the QEL part exists in the generator (hardware-locks.ts, "Exit Device w/ QEL and REX Switch") and a PS914 supply part exists (hardware-more.ts). A6 had to be retyped, so the drawing still draws a strike and a DS160.
2. OPEN Because the drawn lock is a strike, the AC12 power budget (765 mA, no finding) misses the design's real open item: a 24 VDC QEL with 1 A inrush at about 300 ft of composite. With a QEL Typical, Plot could check AC12 lock output and voltage drop and add a PS914.
3. OPEN No power transfer (EPT-10) part on a Typical; typed BOM row.
4. NOTE (design finding) The calc buys no local QEL supply; the task itself flags the voltage drop. Credentials assumed existing.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 8 Pages, check passes, no warnings. 1-3 not re-tested (no QEL exit device door Typical found in the A list; no EPT-10 part).

## Lead thread, Nov 15 (1228ca96)
- 1, 3 FIXED: library A28, Verkada door with a Von Duprin QEL98/99 exit device (by others; QEL on L4, RX switch on L2 to REX1) through an EPT-10 that EDC buys. Notes give the QEL 24 VDC 1.0 A inrush and the PS914 (by others) when the lock output cannot. `device set <job> <doors> --typical A28`.
- 2 still open: no lock-output inrush or voltage-drop check on the AC12, and no PS914 bought by rule.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 1, 3 FIXED and applied: CR-1-01 on library A28; contact swapped to gri-4460a; QEL9847EO-3-26D typed as lockModel (bought, as before); EPT-10 hand row removed (A28 buys EPT-10). Old A1 deleted. 8 Pages, check passes, no warnings.
- 2 still: no AC12 lock output / voltage-drop finding for the QEL 1 A inrush at 300 ft.
- 2 FIXED (ed60e798): the QEL part draws 1000 mA (its pull-in), so a panel lock relay rated lower flags it; Issue (Access control) warns when a lock run's drop passes 10 % of the lock voltage, e.g. "CR-1-01's L4 runs 300 ft of 18 AWG to a 1000 mA exit device...: put a lock power supply at the door (Von Duprin PS914 with 900-2RS for a QEL)". The AC12's own lock output limit is published only as an image on Verkada's help page, so no AC12 rating is checked.
