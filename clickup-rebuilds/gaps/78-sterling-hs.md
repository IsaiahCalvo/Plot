# Job 78: Sterling High School: Verkada access control swap on two buildings, TD53 intercom, AL54 wireless lock, 8 SV25 sensors (ClickUp 86ad12hk6)

- Job: jobs/Sterling High School/ ("Sterling High School.plt", "Sterling High School Access Control and Environmental Sensors.pdf"). Built Nov 14. 24 Pages, job check passes.
- Originals: 78-sterling-hs/originals/ (design.pdf: EDC Visio rev A, Dec 23 2025, two pictures of the customer's marked-up plans, HS and BOE, with EDC's vector tags and red circles; calc.xlsm: Verkada calculator 3.7 Dec 2, the env-sensor version: 8 SV25 + 5-year licenses only). Not downloaded (ClickUp daily cap hit): the AC labor calculator .xlsx and the customer's "Vape and Access control locations.pdf". Work: hs-clean.pdf / boe-clean.pdf (pictures flipped upright and the customer's colored squares and stars whited out by saturation), plan.json, devs.json, ctrl.sh, panels.sh.
- Built: 20 doors (19 on A1 = A6 Verkada AD34 door with contact, REX and lock "existing, reused"; AC-1 on A2 = A9 TD53 intercom door), AC-11 on C1 patched to AL54-CY-SC-01-26-HW with the WH32 (hand BOM line); 4 AC42 (MDF, IDF 1, two in the BOE closet) and 8 AC12 at their doors, per the design's controller-to-door lists; 8 SV25 on M1 (M5 patched). Closets: MDF, IDF 1 to IDF 4 (HS) and BOE Closet, all existing walls, network and racks by others, spots guessed, field verify. Scales guessed (HS 1" = 40' off classroom widths, BOE 1" = 20'), both NTS.

1. FIXED (bf4c8522, C4 + M16) (as job 75) No Verkada AL54 / WH32 Typical: C1 patched; still draws the Schlage AD-400 and asks for a PIM400 gateway. Here the design buys the WH32 and puts it on AC12-7.
2. OPEN A new job has no Block for the vape/environmental sensor though the library has M5: added Block SV (figure airSensor). M5 draws an SV23; no SV25 part to swap.
3. FIXED (re-issued on db07e6a2) Rows now marked `"existing": true` in --patch: A1/A2 draw the contact, REX and lock dashed with "(existing)", the key says so, the BOM buys none. The 19 swapped doors are `device status ... replace` (RP, old readers on the Demolition List). Still open: their reused L2/L3/L4 cables print as new runs on the Cable Schedule.
4. NOTE (design finding) Plot flags each BOE AC42 (4 doors) over its 250 mA 12 V AUX if all four REX motion sensors draw from it (260 mA). The REX devices are existing and may have their own power; field verify, or use AC43 / a separate supply.
5. NOTE (design finding) At the guessed scale the HS is ~790 ft long: 9 drops ran past 295 ft from one MDF, so four IDFs were added. The design names no closets ("Cat6 back to the school network"); the school's real IDFs should be used.
6. NOTE The design's "(AC11)" under AC12-8 reads as a typo for AC-12 (AC12-7 already serves AC-11 with the WH32); built AC12-8 on AC-12.
7. NOTE Plot put an AL600ULACM power supply in the MDF for the TD53 door; the design reuses the existing door power. Left as Plot drew it.
8. NOTE The answering station in the main office (SOW text) has no part in the files; not drawn.

- Re-issued Nov 14 on bf4c8522: AC-11 (CR-1-20) on C4, WH32 GW-1-01 on M16 at the door on AC12-7 (ACP-1-09), hand WH32 line removed, C1 deleted. Needed `block add GW` (no WH32 Block in the job). 25 Pages, check passes.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 26 Pages, check passes.
- 2 still: no SV Block in a new job; M1 SV25 still draws the SV23 (warning).
- Issue now warns that ACP-1-11 and ACP-1-12 AC42 12V AUX each feed 4 REX at 260 mA (overload). This looks new since the first build: a power-budget rule.
- 2 FIXED (682820d2): a new job has Block SV (Sensors, figure airSensor, default Typical M5), and library part `verkada-sv25` swaps onto M5: `typical swap-part <job> M1 SNS --part verkada-sv25`.
