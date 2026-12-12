# Job 129: Hardyston Township, Police Department + Town Hall, Verkada cameras on reused coax + Verkada access control (ClickUp 86aj9ma3z)

- Job: jobs/Hardyston Township/. Built Nov 14 on 3f22cebe plan-less (budgetary) from the task text, HARDWARE_SUMMARY.md and both calculators (video, AC). The .vsdx design and customer scope docx were not pulled (docx not needed; vsdx not on the task). 25 Pages, job check passes.
- Built: floor 1 Town Hall (IDF-1) and floor 2 PD (IDF-3), existing walls/racks, network by others, backbone existing. 26 walkthrough doors AC-1-1..13 / AC-2-1..13 on A1 (AD34 + backplate, existing BEST lock/exit device reused), 12 DR doors get an exit-side AD34 on A2 (library A13, which DR doors is a guess), one unknown IDF-3 reader door (AC-2-14) so readers = 39. 3 TD53 intercoms on A3 (library A22 swapped to TD53 + ACC-IOX-RELAY). 3 AC62 + 1 AC42, 4 AL600ULACM by `gear add AL600`. iPad desk station. 29 cameras: 6 CP63-1TBE (corner + XLARM), 2 CD53-E (CJBOX, the 2 new Cat6 runs), 18 CM42, 2 CM42-S (new block + Typical from N7's spec), 1 CY53-E; all others on job cable X1 "existing coax" (existing). Phybridge CLEER24 by `gear add SW24 --model`; injectors set to ACC-POE-60W. EC-Link x23, VX licenses, UPS, cards/fobs by bom add. Door wiring L/L1 set existing (calc buys no cable). 5-year licenses.
- Calculator compare: AC62 3, AC42 1, AD34 39, ACC-AD-BP 39, TD53 3, ACC-IOX-RELAY 3, LIC-TD 3, LIC-TX 1, iPad + stand, AL600ULACM 4, AC batteries; CP63 6, XLARM 6, CORNER 6, CD53-E 2, CJBOX 2, CM42 18, CM42-S 2, CY53-E 1, ACC-POE-60W 6, LIC-CAM 28, MLT2 1, CLEER24 1, NV-ECLK 23 (bom add), VX52 2 all match. Differences below.

1. FIXED (Nov 14: two readers near each other whose Door names the same door are one door, the second (or the one whose words say exit) its exit reader: 27 door licenses now, not 39) GAP Door licenses: Plot buys one LIC-AC per reader (39, exit readers on DR doors included); EDC buys 25 (per door, minus contingency). Verkada licenses per door: an exit-side reader on the same door should take none.
2. FIXED IN PART (Nov 14: a second reader typed with the same Door prints as that door's exit reader, so each DR door prints once; there is still no DR option on a door Typical) GAP No dual-reader (In/Out) door Typical. Had to place a second reader Device per DR door on "card reader only" A13; the door schedule shows each DR door twice. A DR option on a door Typical (second reader on the egress side) would match EDC's (DR) marks.
3. FIXED (ac99a4ed: an existing Cable Type described as coax / RG59 / EC-Link is the camera's data cable: it takes a switch port and no patch panel; `closet land-all` lands it on the closet's coax switch, a switch whose model or typed box says CLR / CLEER / coax, e.g. `gear add MDF NV-CLR-024-10G`, and keeps CAT6 off it; the BOM buys one NVT NV-ECLK per coax camera, NV-ECLK-PLS for a PoE++ one, unless the Typical keys one. Drop the bom-add EC-Links. Not done: the head-end EC10 module and PACE / eBridge extenders.) GAP No Phybridge / Ethernet-over-coax model (same as job 125). CLEER24 is a typed SW24 and EC-Links are bom adds; cameras on coax have no switch port and the riser/cable schedule shows them on a typed existing cable with no landing.
4. FIXED (Nov 14: a Type 3 PTZ takes ACC-POE-60W; an exterior multisensor takes ACC-POE-60WHS-NA, job 119) GAP PoE++ injectors default to ACC-POE-90W-NA for CP63; EDC buys ACC-POE-60W. Set by `gear set` x6.
5. LEFT (calculators differ: Hillsdale buys two 12 V 6 Ah per AL600, another job called BT126 x2 right, this one buys one 6 Ah; Plot keeps two per supply) GAP AL600ULACM batteries: Plot buys 2 x BT126 (7 Ah) per supply (8); EDC buys 1 x 12 V 6 Ah per supply (4).
6. GAP Viewing station Typical J1 left the VX52 row maker/part blank (BOM "TBD TBD") and buys no LIC-VX license; patched + bom add.
7. FIXED (already on the current build: a by-others network buys no patch panel) GAP Network by others still prints a patch panel, cable manager, PDU and UPS "(by others)" in each IDF; EDC lists none (owner network). OK but noisy.
8. NOTE Budgetary job: 39 readers vs 26 walked doors, IDF-3 relay logic and intercom #3 (unlatch-only on AC-2-8) are open items on the summary; Plot has no place for a budget contingency note except Typical/Device words.
9. NOTE Summary notes say CP53-E in older notes vs CP63 on the BOM; Plot follows the BOM.

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (25 Pages). Open items tested again:
- 3 PARTLY: `gear add NV-CLR-024-10G` now goes in as a typed SW24 (ece55dc1); coax cameras still get no switch port and EC-Links are still bom adds.
- 6 still: no library Typical names the VX52 or buys LIC-VX (the job BOM is right only because of the hand patch).

## Re-check Nov 15 on lead d635e3f9
- 3 PARTLY: the BOM now buys 21 NV-ECLK + 6 NV-ECLK-PLS for the 27 X1 coax cameras (bom add removed; the calc had 23), and the CLEER prints right. But `closet land-all` says "No closet has data cables waiting", and the coax cameras get no CLEER port. The job is plan-less (Devices on no Sheet).

## Fixes on 2f69ddf5 (lead thread)
- 3 FIXED: reused coax lands on a coax switch he added even when the closet has no CAT6 switch of its own and the job is plan-less; `closet land-all` gives the X1 cameras CLEER ports, in tag order, and a 25th onward waits with a note.

## Confirmed Nov 15 on lead abf68504 (rebuild thread)
- Confirmed: 24 coax cameras land on the CLEER, and 3 wait (27 on X1; the calc buys 23 EC-Links). Check passes.
- 6 FIXED (34d29978): library J5's VX52 row reads maker Verkada, part VX52 (no more TBD), and each VX52 buys LIC-VX-<term>Y-CAP. A LIC-VX line already typed under Other Items stands and Plot adds no second one; drop the bom add if you like.
- VX52 Block (as 79-3): a new job's VS Block takes J5 (re-checked Nov 15).
