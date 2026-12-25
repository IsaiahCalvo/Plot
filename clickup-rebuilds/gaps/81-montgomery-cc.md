# Job 81: Montgomery Township Community Center: 3 Verkada exterior cameras + 1 wireless ENGAGE door on an AC12 (ClickUp 86af9ygk6)

- Job: jobs/Montgomery Community Center/ ("Montgomery Township Community Center", "Montgomery Community Center Video and Access Control.pdf"). Built Nov 14 on bf4c8522. 14 Pages, job check passes.
- Originals: 81-montgomery-cc/originals/ (layout.pdf: System Surveyor aerial, June 1 2026, vector marks: 2 CD63-E, 1 CY53-E, the existing network node; calc.xlsm: Verkada calculator 3.7 "montgomery_dual", Feb: 1 CY53-512E + YJBOX + 3-year multisensor license, 25 ft conduit; aclabor.xlsx: EDC AC labor calculator, 1 wireless interior door: AC12, ACC-POE-60WHS, ACCX-HUB-GWE, Schlage NDEB wireless cylindrical lock, 100 ft Cat6, 50 ft RS-485, AA batteries). Not downloaded: 12 site photos (Feb 10).
- Built: C-1-01/02 CD63-E on N1 (library N18, L-bracket), C-1-03 CY53-E on R1 (library R7, junction box, two heads 216/309). Closet "Network Node" at the survey's NODE-001: existing wall, rack and network by others. Door CR-1-01 on C1 (library C3 patched to the NDEB cylindrical lock, bought by EDC), Engage hub GWE-1-01 on M1 (library M10 patched to ACCX-HUB-GWE), AC12 ACP-1-01; all three unplaced ("owner to locate at field survey"): the door is on no drawing. Cable lengths typed from the AC calc (100 ft Cat6, 50 ft RS-485). BOM lines: PoE++ injector, AA batteries, 25 ft conduit. 3-year licenses. Plan 1" = 16' (guessed off parking stalls), tone photo.

1. OPEN (as Verkada jobs) A new job has no Block for the ENGAGE gateway though M10 is in the library: added Block GWE (figure gateway). Same for the WH32 (job 75).
2. OPEN No ENGAGE cylindrical (NDE) door Typical: C3 is the LE mortise; patched the lock row and subtitle; the drawing still shows the LE.
3. OPEN An unplaced AC12 got no cable home ("no cable takes it home"); had to set `--cable A1`. Unplaced Devices print no length until `--cableLength` is typed (job check fails cables until then).
4. OPEN No PoE++ injector for an AC12 when the switch is by others; the AC calc buys ACC-POE-60WHS. Hand BOM line.
5. NOTE (design finding) The Feb camera calc buys only the CY53-E; the June layout adds two CD63-E with no hardware, mounts or licenses priced. Plot buys their L-brackets and 3-year licenses; the estimate should be updated.
6. NOTE (design finding) The AC labor file is named "montgomery_school_1dr_addon" while the task is the Community Center; the one door's location is in neither file (site photos may show it). Field verify.
7. NOTE Scale guessed off parking stalls (~9 ft); cable runs measured on it are estimates.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 14 Pages, check passes, no warnings.
- 1 still: no ENGAGE gateway (GWE) Block in a new job; GW is the WH32.
- 3 FIXED for the AC12 cable: an at-door AC12 takes its CAT6 (415ad).
- 2, 4 not re-tested.
- 1 FIXED (72535a64, f0f0759d; re-checked Nov 15): a new job's GW Block is the gateway Block (default M16, the WH32). For a Verkada ENGAGE hub set `block typical <job> GW --typical M17` (ACCX-HUB-GWE) or M10 for a Schlage GWE; M18 is the PIM hub, M19 the Aperio AH30.
