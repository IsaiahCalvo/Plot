# Nov 10 content check: checker E

Jobs: St Leos, Camden Academy, Cape May Community Center, Cape May Welcome Center, Cape May Public Works.
Status: done, all five jobs. Fixes are logged in each job's gap log under "Nov 10 content check". Backups: scratchpad/fixbak/content/<Job>/.
Extra rule kept: no backdrop, crop, scale or display setting touched; no Drawing Scale or cable length set.

## St Leos (16-st-leos-lincroft) — 2 mismatches FIXED, 5 OPEN
Checked against originals/layout.pdf (3 raster pages: tags, red callouts, legends) and the four ac-calc-*.xlsx (Hardware+ BOM, summed). AD34 9, TD33 4, AC12 3, AC42 2, iPads/stands/TX licenses 4, LIC-AC 9, LIC-TD 4, HES 9400-630 x3, 6400-32D x5, ND96, M420P, SCAN 2B, ACC-BAT-4AH x2, Adams Rite 4500, door numbers AC1 to AC13, old tags (1DR, ICEP, ICMS, ACSCTL), panels and their doors, address, date 10/28/2025: MATCH.
1. AC4 lock hardware. Set: IC-1-04 on Typical A2 "Existing Rim Latch Reused", hardware "Existing electrified rim latch, reused", B05 note 5 the same. Original: layout.pdf p.1 red callout "AC4 has existing RIM surface strike to be reused." (the rim latch callout is AC7 only, p.2). FIXED: new Typical A8 "Verkada TD33 Intercom Door, Existing Rim Surface Strike Reused, No REX" (A7's wiring with the strike as existing, by others), IC-1-04 on A8, hardware and B05 note 5 reworded. Adds page L07 (29 pages).
2. REX button part. Set: Schlage 623-RD-EX. Original: ac-calc-church.xlsx Hardware+ BOM B8 "623-RD-EX-SF626". FIXED (B1 parts row).
3. OPEN: door contacts. Set 13 (one per door). layout.pdf legends: Door Position Switch 4 + 7 + 2 = 13. Calculators buy 4460A 1 + 2 + 7 + 1 = 11. Originals disagree; set follows the layout.
4. OPEN: a third "Single Door" hexagon, 1DR-014, on the School first level between Boiler and the Cafeteria (layout.pdf p.3; legend Single Door 3). It has no AC number, reader or contact, and no calculator prices it. Not in the set.
5. OPEN: conduit. Set buys "Conduit and fittings" at AC2 (Church Entrance). layout.pdf p.3 at AC2: "Existing Conduit to be Reused ... Reuse cable pathways." The only conduit line is in ac-calc-parish.xlsx (MISC-COND x1), not the church calculator. B02 note 5 "extend the existing conduit" has no source on hand.
6. OPEN: plan notes with no source on hand (the ClickUp scope text is not in the folder): B04 note 4 (door operator at IC-1-02 by others), B06 note 4 (MDF is the existing 2nd Floor IDF), closet rooms (Boiler Room, Office), desk station rooms. Parish legend also counts "General Component 1", not identified.
7. OPEN (logged before): 2 AL600ULACM lock supplies and 4 batteries no calculator buys; cable makers (set Belden/Remee; calculators GENGS6PL-WH and "EDC AC COMP").
Wording kept: AC1 "Existing recessed electric strike, reused"; layout says "Existing electronic recessed latch to be reused".
Re-issued: 29 pages, 3 warnings (the three known existing walls), job check passes.

## Camden Academy (11-camden) — MATCH
Checked against verkada-calc.xlsm (Bill of Materials), gridless-proposal.pdf (quote 1560406, read from the page picture) and solar-analysis.pdf. CD63-512E-HW x2, LIC-CAM-5Y-CAP x2, ACC-MNT-LBRAC-1 x2, ACC-MNT-POLE-1 x2, GS2-LTE-3, GSX-001, GSX-SP-2 x2, GSX-019 x2, GSX-024 x2, GS-LIC-3Y, 2 CAT 6 runs, no switch, date 03/25/2026, study figures (Sentry 2, 4 panels, 2 CD63-E, 99.8%, Pennsauken): all match. No job change, not re-issued.
Not from an original (logged before): mount heights 10 ft and 12 ft, the typed 20 ft cable lengths, pole by others, no site address. The calculator spells the customer "Camdem".

## Cape May Community Center (04-cape-may) — 5 mismatches FIXED, 1 CODE, 1 OPEN
Checked against community-center-cameras.xlsm (Bill of Materials, Labor Calculator). 5 indoor + 4 outdoor + 1 multisensor, 10 CAT 6 runs, 1 switch JL683B, LIC-CAM-5Y x9, MLT4-5Y x1, LBRAC x4, CORNER/XLARM/HPEND x1, injector x1: MATCH.
1. Camera part numbers. Set: CM42, CD63-E, CH53-E. Original: Bill of Materials CM42-256-HW x5, CD63-512E-HW x4, CH53-1TBE-HW x1. FIXED (Device Models and Typical rows).
2. Junction boxes. Set: "Junction Box (See Note 2) | TBD | TBD" x5 on N2 and R1; none for the CM42s. Original: ACC-MNT-SJBOX-1 x5 and ACC-MNT-CJBOX-1 x5. FIXED: N2/R1 row is Verkada ACC-MNT-SJBOX-1 (5 outdoor cameras, as the Welcome Center calculator pairs them); ACC-MNT-CJBOX-1 x5 added as an Other Item for the 5 CM42. N1's detail still draws a bare surface mount (design call, logged).
3. Patch panel. Set: Panduit CPP24FMWBLY + CJ688TGBL. Original: SEMUP6F1-24L-RS "24 port patch panel" x1. FIXED (typed part; maker prints TBD, the calculator names none).
4. Closet said the network is by others. Original buys the switch, patch panel and UPS. FIXED (`closet wall --network edc`; rack and PDU kept by others, the calculator buys neither).
5. CODE: C01 Video System Diagram still prints "Network Switch (By Others)" with the closet set to EDC and the switch by EDC.
6. UPS. Set: APC SMT1500RM2U in the rack. Original: Bill of Materials rows 17 and 18, LENSUPS1500a x1 + LENSUPSshelf x1 (wall shelf). FIXED by hub decision (see "UPS fix" below).
7. OPEN: more than the calculator: NM2 cable manager by EDC, rack and PDU (by others). No plan, so all 10 cameras are Unplaced and locations are generic.
Re-issued: 8 pages, 1 warning (10 Devices Unplaced, as before). job check: cables fail for no length, as before (no plan; lengths were not made up).

## Cape May Welcome Center (04-cape-may) — 5 mismatches FIXED, 1 CODE, 1 OPEN
Checked against welcome-center-cameras.xlsm. 4 CD63-E + 1 CH53-E, 5 runs, switch JL683B, licenses, LBRAC x4, CORNER/XLARM/HPEND, injector: MATCH.
1. Camera part numbers CD63-E, CH53-E; original CD63-512E-HW x4, CH53-1TBE-HW x1. FIXED.
2. "Junction Box TBD" x5; original ACC-MNT-SJBOX-1 x5. FIXED.
3. Patch panel Panduit; original SEMUP6F1-24L-RS. FIXED.
4. Network by others; original buys it. FIXED (rack and PDU kept by others).
5. CODE: C01 "Network Switch (By Others)", as above.
6. UPS APC SMT1500RM2U; original Bill of Materials rows 15 and 16, LENSUPS1500a + LENSUPSshelf. FIXED by hub decision (see "UPS fix" below).
7. OPEN: NM2, rack, PDU beyond the calculator; 5 cameras Unplaced.
Re-issued: 7 pages, 1 warning (5 Devices Unplaced). job check: cables fail for no length, as before.

## Cape May Public Works (04-cape-may) — MATCH, 1 small fix
Checked against public-works-cameras.xlsm. CR63-512E-HW, LIC-CAM-5Y-CAP, ACC-BAT-430WH-E-1, ACC-MNT-SOLP-1, ACC-SOLP-100W-1, ACC-POLE-1, ACCX-TAP-DC100-E, no cable run, no switch: match line for line.
1. Camera Schedule part read CR63-E; original CR63-512E-HW. FIXED (Device Model).
CODE (seen before): Camera Schedule prints "No lens figures" for the CR63-E.
Re-issued: 6 pages, 1 warning (1 Device Unplaced). job check passes.

## Code faults
- C01 Video System Diagram prints "Network Switch (By Others)" whatever the closet's network setting and the switch's own "by" say (Community Center, Welcome Center).
- A typed gear part with no maker prints "TBD" in the BOM Manufacturer cell (SEMUP6F1-24L-RS).
- `closet wall --network edc` also flips the rack and PDU to EDC; each has to be set back by hand.
- `typical new --wiring` still splits the parts rows wrong (maker "Door Position Contact", part "GRI 4460A"; St Leos A8, patched).
- No lens figures for CR63-E.

## UPS fix, Community Center and Welcome Center (hub decision, Nov 10)
Backup: scratchpad/fixbak/content-ups/<Job>/.
- Rack UPS hidden (`gear hide MDF UPS-1`), a wall-shelf UPS added (`gear add MDF UPSW`) and retyped to the calculator's part: `gear set MDF "add#1" --model LENSUPS1500a --maker EDC --description "Uninterruptible Power Supply (1500a), on a Wall Shelf"`. `bom add --part LENSUPSshelf --maker EDC --qty 1` "Wall Mount Shelf for 1500a UPS". Maker EDC as the PD set names its LENS parts; the calculators name none.
- Now prints: G01 wall layout draws UPS-1 LENSUPS1500a on a shelf on the plywood, the rack elevation has no UPS, BOM reads LENSUPS1500a x1 and LENSUPSshelf x1, no APC UPS anywhere. No note or riser named the UPS.
- Still prints wrong (code): the "Rack Power" table says "Total on the UPS 4.60 A" for the switch alone and the injector sits in a separate wall table, so the wall UPS shows no load of its own (before: 5.35 A with the injector). The box is drawn at the APC SMT1500C tower's size; the calculator gives no size.
- Re-issued: Community Center 8 pages, Welcome Center 7 pages, 1 warning each (Unplaced, as before). job check: same cables-no-length fail as before, nothing new.
