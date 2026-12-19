# Job 76: Gamer's Choice warehouse, Long Island City: Verkada cameras, UniFi network, one maglock door, BP32 alarm (ClickUp 86ajvaefp)

- Job: jobs/Gamers Choice/ ("Gamer's Choice.plt", "Gamer's Choice Network, Video, Alarm and Access Control.pdf"). Built Nov 14. 20 Pages, job check passes.
- Originals: 76-gamers-choice/originals/ (layout.pdf: EDC Visio design rev C, Aug 16, vector marks over a picture of the customer's plan; cam-calc, ac-calc and net-calc .xlsm). Not downloaded: the .vsdm (same as the PDF) and the SOW .docx (the PDF's install notes carry the scope). Work: pair.py / pair.json (marks and tags off the vector layer), devs.json, views.sh, clean.pdf (the plan picture alone, flipped upright: transform d<0).
- Built: 16 CD53 (15 on N3 junction box, C-1-15 on N2 patched to ACC-MNT-PEND-1 on a threaded RMC drop below the ductwork), 9 CM42 (N1), 4 U6-Pro APs (W1 patched), door D-1-01 on B1 (B5 patched: MG600DT, DS161, IPB-100, maglock's own door sensor) on an at-door AC12, BP32 (I2), BK22 on PoE (I3), 3 QC11-W (I1), MDF in the electrical room with USW-Pro-48-POE, 69586-U48, LENSUPS1500a typed, 18U rack; UDM-SE, DAC, UPS shelf and EV3 cards as hand BOM lines; 1-year licenses (the calc's term). Scale guessed at 1" = 8' off desk benches and column bays (~200 ft building), marked NTS.

1. FIXED (bf4c8522) (bug) A QC11-W door sensor counts as a camera: `keyCamera` takes any key row whose words hold "sensor" (CAMERA_WORDS in view-cone-resolve.ts), so I1 "Wireless Door and Window Sensor" asked for a cone and failed job check. Would hit every job with I11 (QC11) or any keyed "... Sensor" part. WORKAROUND: key row reworded "Contact".
2. OPEN A Device tagged DC-x first went on Block DC (Doors) with an intrusion Typical: Issue warned "Wrong Typical". The wireless door/window contact has no Doors Block; DPC (Intrusion) fits. `device block` moved them; tags stay DC until set by hand (did).
3. OPEN (part fixed) `typical swap-part` now draws catalog mounts: N2 draws ACC-MNT-PEND-1. Still no MG600DT or U6-Pro drawn part: B1 draws an M62 and W1 an Aruba AP-635 (two Issue warnings). A18 names the MG600DT in its key but has no swap part either.
4. FIXED B5's maglock row was "(by others)"; `--patch {"parts":[{"key":3,"byOthers":false}]}` sets EDC (the field is byOthers, not by); here EDC furnishes the MG600DT (design's Proposed Hardware).
5. OPEN No Ubiquiti gear in the closet catalog: switch, patch panel and UPS typed; the UDM-SE gateway has no closet slot (hand BOM line). The typed 69586-U48 still "lands 24 drops" and Plot adds a second 24-port panel, cable manager and PDU (hidden). The rack takes no model (SRW18USDP): 18U Middle Atlantic stands in.
6. NOTE The design shows PB-1-01 (the IPB-100) with its own tag; in Plot it is part of the door's Typical, so it has no tag of its own on the plan.
7. NOTE BP32 location is not on the design; put beside the MDF (the BK22 is at the entrance, as drawn).

- Re-issued Nov 14 on db07e6a2: 20 Pages, check passes, two Issue warnings left (W1, B1 drawn parts).

## Fixed in Plot (Nov 14, PR #391)
- Gap 1: a bare "Sensor" no longer makes a key row a camera (only Multi-, Dual- or Quad-Sensor do), and only a camera Typical is read by its words. I11's QC11-W asks for no cone. The "Contact" rewording can stay or go.

- Re-issued Nov 14 on bf4c8522: I1 key back to "Wireless Door and Window Sensor"; the cones check now passes with the real word. 20 Pages.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 20 Pages, check passes.
- 5 PARTLY: the catalog now has USW-Pro-48-PoE and UXG-Lite. The W1 U6-Pro row still draws the Aruba AP-635 (warning).
- B1 MG600DT still draws the M62 (warning).
- 2 not re-tested.
- 3 FIXED (682820d2): library parts `locknetics-mg600dt` (the MG600DT is Locknetics/Allegion, not Securitron; A17/A18 keys now say Locknetics, size and 0.5 A at 12 V from data sheet 113789) and `unifi-u6-pro` (Ø7.8 x 1.4 in, 13 W PoE). Swap them in: `typical swap-part <job> B1 ML --part locknetics-mg600dt`, `typical swap-part <job> W1 1 --part unifi-u6-pro`.
