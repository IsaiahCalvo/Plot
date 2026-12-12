# Job 133: OneKey Gateway Commons, Highland NY - i-PRO video, i-PRO (Mercury) access control, Aiphone IXG intercoms (ClickUp 86ahz5zzb)

- Job: jobs/OneKey Highland/. Built Nov 15 on 30d7cf86 (lead branch tip) from the civil site plan (4 three-storey mixed-use buildings + clubhouse), the owner's Low Voltage SOW with EDC's in-scope stamps, and EDC's i-PRO video, i-PRO access and Aiphone intercom calculators. The ClickUp "onekey Design" PDF is another OneKey site (Verkada, 9 doors; "verify site") and was not used. 31 Pages, job check passes.
- Built (plan-less in the buildings, spots guessed on the site plan): MDF in Building 3, IDF 1 in Building 1, IDF 2 in the clubhouse. 25 WV-U22750-F3L domes (6 per building parking level + clubhouse), 3 WV-S66700-Z3 PTZ on corner brackets, 1 WV-X15302-Z1L LPR at the Roberto Ave gate. 5 card-reader doors (A1, owner pre-electrified locks by others) + IX-DV package room door on MP1502 in the MDF with MR52 subpanels in IDF 1 and IDF 2. IXG-DM7-HIDA entrance (A4, spec copy of A23), 58 IXG-2C7 tenant stations (I1, schedule only, 50 ft each per the calc's 3 boxes), 8 APs and 4 phone-line drops (owner to locate). NVR, monitor, UPS, LPR license, 10 QJB502A-W backboxes, IXGW-TGW, 100 fobs by bom add.
- Calculator compare: domes 25, PTZ 3 + shroud/corner/wall 3 each, LPR 1, MP1502 1, MR52 2, IXG-DM7 1 + SBX 1, IXG-2C7 58 + FMK 58, IX-DV 1 all match. Plot has 3 Trove2M2 (one per closet) where the calc buys one T2MK7F8MC: the calc runs every reader to one closet, which Plot flags past 250 ft.

1. GAP No library parts for i-PRO WV-U22750-F3L (4K indoor dome), WV-S66700-Z3 (8MP PTZ), WV-X15302-Z1L (LPR) or the WV-QSR506-W shroud; nor lens figures, so no cones until `device view --heading`. Built on WV-U2540LA / WV-U65301-Z1 / WV-S1536LA Typicals with patched rows; Issue keeps "wiring still draws" for each.
2. GAP No Aiphone IXG parts or Typicals: IXG-DM7-HIDA entrance station (+ SBX-IXGDM7), IXG-2C7 tenant station (+ IXG-FMK-2C7), IXGW-TGW gateway. Tenant stations had to be a data-outlet spec copy given kind intercom; the DM7 a copy of A23 (IX-DV) with the strike row overwritten.
3. FIXED (dfc3bcce: a job copy left with none of the library entry's model part numbers is that library Typical no more: `typical new --from-library J4` brings a fresh J4 beside J9, and `device set --typical J4` takes it) GAP A library Typical patched into another product cannot be brought in fresh: after J4 became the tenant station and was recoded J9, `typical new --from-library J4` refuses ("has J4 already, as J9") and `device set --typical J4` / `library:J4` silently resolve to J9 (no change, no error).
4. GAP A Device on an intercom Block given a network Typical prints "Wrong Typical" 58 times; fine as a check, but there is no intercom Typical for an apartment station to pick.
5. FIXED (82089ab1: `panel assign` moves a door that has a closet of its own to its panel's closet; a door with no closet of its own already followed its panel) GAP `panel assign` to a subpanel in another closet leaves the door's closet where it was: CR-1-01/02 kept closet MDF, so their reader cable "rode the backbone outdoors" from the MDF until `device set --closet "IDF 1"`. The door should home to its panel's closet.
6. FIXED (488cc13e: fire words that say what each kind does, fail-safe and fail-secure, fit either lock, so a fresh A1 no longer warns). GAP Library A1 contradicts itself: Issue says "A1's wording says fail secure; this Typical is Fail Safe". Seen on a fresh library A1.
7. NOTE `typical show` of library J1 prints the jack row as "61110-RW6 (Qty 2) (Qty 2)".
8. NOTE `spec from` copies drop row patches (known); here it was useful, the copy came back as a plain library outlet.
9. NOTE A1's card reader prints TBD (no reader in the i-PRO calc either; mullion readers by the door vendor? left TBD).
- 7 FIXED (636dd615): the jack row reads "61110-RW6" with Qty 2, printed "(Qty 2)" once; older job copies print and buy the bare number.

## Fixes on 5b5d856c (lead thread)
- 2 FIXED: library A27 is the IXG-DM7-HIDA entrance station door (SBX-IXGDM7 row, relay output 1 at 3 A to the lock power supply, strike, no panel); K1 is the IXG-2C7 tenant station with the IXG-FMK-2C7 flush kit on a wall outlet at 48 in; the IXGW-TGW gateway, IXG-2C7 and IXG-DM7-HIDA are library parts. `device add --block IC --typical K1` and `--typical A27` bring them in.
- 4 FIXED: K1 is an intercom Typical, so an intercom Device on it prints no Wrong Typical.
- 1 FIXED (lead thread): library N35 (WV-U22750-F3L 4K indoor dome, surface ceiling), S5 (WV-S66700-Z3 4K 30x PTZ on the WV-QWL506-W wall bracket, 802.3bt Class 6) and Q13 (WV-X15302-Z1L LPR bullet), each with an i-PRO Block and lens figures, so cones draw. WV-QSR506-W is i-PRO's 4-screw mount bracket adapter: not in a Typical, buy it by bom add when the PTZ hangs that way. The U22750's angle (105 deg) is taken from the U22350 in the same body.

## Re-check Nov 15 on lead 71c0401a

- Applied library parts: IC-1-02 now `library:A27` (IXG entrance door), 58 tenants now `library:K1`; hand-made A4/I1 deleted, renumbered and landed. i-PRO swaps: N1 → WV-U22750-F3L (N35), S1 → WV-S66700-Z3 (S5), Q1 → WV-X15302-Z1L (Q13). 32 Pages, check passes.
- Still happens: K1 BOM device row leads with "Leviton | 41080-1WP | 58" (first part in K1's list) instead of Aiphone IXG-2C7.
- Still happens: S1 key 2 WV-QSR506-W warns the drawing still draws the Axis TQ3101-E.
- Still happens: IXGW-TGW stays a bom add (bi7); distance warnings C-1-28 (350 ft) and CR-1-04 (270 ft) remain (real, field-verify).
- Re-issue follow-ups FIXED (fd506156): K1's tenant station is key 1 and leads its BOM rows; a job with IXG tenant stations buys one IXGW-TGW (unless a Typical keys it or a bom add line names it); WV-QSR506-W and WV-QSR501-W are catalog mounts, so a row swapped to them draws them.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- S1 key 2 swapped to WV-QSR506-W; warning gone. 32 Pages, check passes.
- Still: K1 BOM device row leads with Leviton 41080-1WP x58, not the IXG-2C7; IXGW-TGW still a bom add.
- K1 BOM row FIXED (1501bb9a): a device row skips a faceplate, jack, box or mount keyed ahead of the Device, so the job's old K1 copy leads with Aiphone IXG-2C7 x58 (checked on a copy of the job).
