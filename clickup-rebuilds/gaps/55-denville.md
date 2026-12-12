# Job 55: Township of Denville, downtown cameras (ClickUp 86ak59dv0)

- ClickUp: read only. Originals in 55-denville/originals/: layout.pdf (System Surveyor export on a Google aerial, "Estimate Only", John Melluso, Sep 8), calculator.xlsm. Not downloaded: seven site photos (IMG_33xx.jpeg).
- Job: jobs/Denville Downtown/ ("Township of Denville, Downtown Cameras.plt", "Denville Downtown Cameras.pdf"). Built Nov 14 on 0f45956b.
- 9 pages on 11x17. `job check` passes 11/11. 30 Devices on light poles, no cable rows (wireless).
- The design (calculator): 17 CB63-TE bullets (pole mount, extended visor, square junction box), 10 CD63-E (L-bracket, circle junction box), 3 CH63-E (pendant cap, large arm), a Verkada pole mount and a GW31-E Wi-Fi gateway on all 30, 20 outdoor + 20 indoor 90 W injectors, 5-year camera and gateway licenses. The survey names the bullets CB62-E; the calculator buys CB63-TE, and I followed the calculator.

## How it was built
1. Plan: the aerial placed --fit and cropped (`sheet plan --crop`) to drop the "Clear search results" chip from the Google screenshot. Working scale 2.7 px/ft off parked cars (my measure), printed NTS.
2. Spots, models and aims from the export's vector icons, labels and cones (work/spots.json). Labels sit 25 pt under each icon, and close icons share labels, so tags were matched by an assignment on label offset and model (scipy linear_sum_assignment); all 30 matched at zero cost. CH63-E heads spread evenly (the survey draws no fan).
3. Typicals from the library, rows set to the calculator: Q1 (from Q4) CB63-TE pole, N1 (from N18) CD63-E pole with L-bracket, R1 (from R5) CH63-E pole on large arm; each lists the pole mount and its GW31-E.
4. No closet: the cameras link by Wi-Fi gateway at each pole, so each Device is `--closet none --reach cell --cable none`. Injectors and gateway licenses as BOM rows.

## Plot vs the design
- Every calculator line matches the BOM count, plus 17 Ditek surge protectors Plot's bullet Typical carries (the design has none).
- Beyond the design: schedules with aims and lens figures, details per type, a numbered plan.
- Less than the design: no network side at all; where the gateways join the town network is not shown (the design doesn't show it either).

## Plot gaps and faults
Missing
1. No wireless camera link: a camera on a Wi-Fi or mesh gateway has no Block, Typical part or riser drawing. `--closet none` still made 30 unlanded A1 rows with no length until `--cable none`; `--reach cell` draws a cell cloud, which is not what a GW31 is.
2. No GW31-E part; it rides as a Typical row with no power or link check (it needs PoE from the outdoor injector).
3. No CB63-TE (telephoto bullet) part: Q1 still draws the CB63-E (no Issue warning, because the base model matches).
4. Survey labels that crowd each other: nothing in Plot reads a System Surveyor export; matching 30 tags took an assignment script.

Awkward
5. A Google screenshot chip had to be cropped out; `sheet plan --crop` did it cleanly without moving any Device (unlike re-placing the file, job 49).

## Open (EDC's picks, logged, never asked)
- Working scale 2.7 px/ft; all cameras on existing light poles (field verify); injector split 20/20 as the calculator carries.
- Head aims on the three CH63-E.
- Not judged in a separate look pass yet.

## Fixed in Plot (Nov 14, PR #383)
- Gap 1: `device set <job> <devices> --reach wifi` (Wi-Fi, wireless or gateway) marks a Device on its own Wi-Fi gateway. It homes to no closet, pulls no cable (no rows, no riser group), Issue asks for no cable, and the System Diagram draws a dashed wireless link to the LAN named "... on their own Wi-Fi Gateways". No `--closet none --cable none` needed. Checked on a copy: 30 cameras, no A1 rows, job check passes.
- Gap 3: library part verkada-cb63-te, and Issue now warns when a row lists one known camera and the drawing draws another of the same stem (CB63-TE over CB63-E). `typical swap-part D Q1 1 --part verkada-cb63-te` clears it.
- Left: 2 (GW31-E as a part with a power check), 4 (System Surveyor import).
