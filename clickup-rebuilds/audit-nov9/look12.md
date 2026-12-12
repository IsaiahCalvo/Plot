# Look pass 12 (Nov 10, about 14:20 UTC, build b58b7438, v322)

Three checkers read all 28 issued sets beside Schneider SE-011. Their reports: look12/A.md, look12/B.md, look12/C.md; pictures in look12/img/.

**Count: 18 BETTER, 1 EQUAL, 9 WORSE.** Pass 11 was 17 / 1 / 10. Specialty Steel moved up.

| Job | Pass 11 | Pass 12 | Note |
|---|---|---|---|
| Davion | BETTER | BETTER | closet words on leaders read well |
| Cape May PD | BETTER | BETTER | notes clear of the cone |
| CPC High Point | BETTER | BETTER | G01 expansion closets disagree with Cable Schedule (being fixed) |
| Englewood Parks | BETTER | BETTER | |
| Fort Lee BOE | BETTER | BETTER | B01 lines pale |
| Hillsdale GGW | BETTER | BETTER | carried; text scan only this pass |
| Kent Place | BETTER | BETTER | B04 "IDF 2 (IT)" label needs a leader (being fixed) |
| Manchester HS | BETTER | BETTER | |
| Mountainside Schools | BETTER | BETTER | soft picture |
| Noor-Ul-Iman | BETTER | BETTER | pale backdrop |
| Noor-Ul-Iman Add-on | BETTER | BETTER | |
| River Edge | BETTER | BETTER | thumbnail glance |
| Saddle River | BETTER | BETTER | |
| Saint James | BETTER | BETTER | thumbnail glance; see "After the pass" |
| Somerset County ES | BETTER | BETTER | |
| Watchung Hills | BETTER | BETTER | firmer: G01 to G08, rack bubbles clear |
| YMCA Camp Mason | BETTER | BETTER | |
| Specialty Steel | WORSE | **BETTER** | B01 cleaned by us now reads as a plain plant layout; lettering soft and pale |
| Maria Varisco | EQUAL | EQUAL | B04 has no north arrow (source gives none) |
| Avon | WORSE | WORSE, much nearer | level the pictures, mend two names, move B03 labels (being fixed) |
| Calvary Old Bridge | WORSE | WORSE | B01 watermarks (being fixed); B02 is a hand sketch, needs a true plan |
| Camden Academy | WORSE | WORSE | no site plan exists on ClickUp |
| Cape May Public Works | WORSE | WORSE | no site plan exists |
| Cape May Community Center | WORSE | WORSE | no site plan; no cable lengths |
| Cape May Welcome Center | WORSE | WORSE | no site plan; no cable lengths |
| Hazlet Schools | WORSE | WORSE, much nearer | B01 and B03 now EQUAL; B02 and B04 need marks boxed out and bubbles off names (being fixed); no bar scale or lengths in the source |
| South Amboy | WORSE | WORSE, near | B01, B02 EQUAL; B03, B04 names eaten or cut; B06 blotches |
| St Leos | WORSE | WORSE, nearer | B02 to B04, B06 need a true line plan; B05 a sharper aerial; new data faults below |

## What each short job still needs
- Avon, Hazlet: the fixes now running; then a fresh look.
- South Amboy: clean B06; restore names and entrance numbers on B03 and B04 from the source scans.
- St Leos, Calvary B02: a true line plan. None on ClickUp.
- Camden, three Cape May satellites: a site plan. None on ClickUp. Community and Welcome also need lengths the source does not give.
- Varisco: a north direction for B04.

## New faults, job side (hub)
- St Leos: I01 Termination Location puts ACP-1-01, -02, -03 in the closets while G01 and G03 put them at the doors; H01 says "Typical for ACP-1-02" but shows the A5 strike door (ACP-1-02 is the B1 maglock door); G02 Terminations and H Sheets name doors by old tag; no Enclosure row for LPS-1-03; tag CR-D-01-02 on three G03 rows.
- CPC: EXP-1-02 and EXP-1-03 closet; G01 key item 2 "Bogen Nyquist Paging Head End".
- Calvary: Old Tag "INT-8" on three cameras; TBD rows.
- Kent, Noor: camera details still say "Podium", "Stone Wall", "Outdoor Panel"; Kent scale label 1" = 17'-5 1/2"; Kent G12 UPS row TBD.
- Hazlet: blank zone load cells; "Hazlet, NJ" on plan title blocks.
- Specialty Steel (carried): five rows tagged ZN-01-01, Amplifier Schedule one row, U1 against U1H. River Edge "Network Closet (TBD)".

## New faults, code (sent to the lead)
- Intercom bubbles print the cable half cut ("A1,L") on St Leos.
- Table-only wall Sheets mostly blank (Hazlet G01, St Leos G02); one-row Patching Schedule alone on D01 (Fort Lee, Calvary, Community, St Leos, Watchung, YMCA); Varisco H01 two two-row schedules alone; Calvary C01 small on a blank Sheet.
- Small wall text: Davion S05 4.9 pt, Cape May PD G02 5.3 pt, Calvary G02 5.5 pt, Camden M01 4.7 pt.
- South Amboy G02 "120 VAC (not published)" under Max. Amps.
- Risers: St Leos C01 lines through frames, C02 "(See C02)" on itself; Watchung C01 three rows on one floor line; Watchung B05 bubbles with no leader; Davion "IDF 3" label no leader.
- Kent Drawing List names G01 only "Schedules".
- Hazlet plan Sheets print grey though set to Color (being checked).

## After the pass (v324, 47ba6f28)
- `sheet scale --scale none` run on Varisco B04 and Saint James B01 (plans not to scale). Lengths measured there now print blank (Varisco 3 rows, Saint James all 5) and Saint James loses its five camera cones. Job check now fails plans/cables on both, and cones on Saint James. Sent to the lead: a no-scale Sheet should not fail the bar scale check, and cones should still show view direction.
- 14:28 UTC, coordinator's call: losing cones and lengths is worse than a plan a little off. Both Sheets are back on their old scales (job files restored from the backup). Each already carries a note that the plan is not to scale and lengths are estimates to field verify, so no second note was added.
- All 28 re-issued on v324; check results in check-v324/.
