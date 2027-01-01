# Job 125: Lodi Housing Authority VSS upgrade, 4 locations on 3 site plans (ClickUp 86ajdw5uy)

- Job: jobs/Lodi Housing Authority/ ("Lodi Housing Authority VSS Upgrade.pdf"). Built Nov 14 on 3f22cebe from EDC's 3-page Visio PDF (rev A 7-15-2026: De Vries Park; Caniano + Ciliberto; DiChiara), the three per-site calculators and SOWs (SOWs and .vsdm not pulled). 15 Pages, job check passes.
- Built: B01-B03 each `sheet own-site` with its site and address; plan = each page's aerial (work/plans.pdf; page 1's image is stored upside down and needed a flip). Spots from the coloured symbols matched to tag words (work/spots.py); the 4 interior CD53 at De Vries have no symbol and were put inside the office building. All 18 cameras `replace` (new Verkada where an old camera comes off) with A1 marked existing (reused Ethernet / coax / PACE); each Device's description says which transport it reuses. Typicals: CD63-E + CJBOX, CD53 at the existing mount, CH63-E wall arm (HPEND + XLARM), CH63-E corner (R14), CY63-E corner arm, CY63-E on YJBOX. Injectors set to ACC-POE-60WHS-NA by `gear set`; EC10, EC-Link+, PACE1PRD, eBridge and patch cords by `bom add`. Scale guessed from car lengths. 5-year licenses.
- Calculator compare (3 sheets added): CD63-E 6, CD53 4, CH63-E 4, CY63-E 4, LIC-CAM-5Y 10, MLT2 4, MLT4 4, CJBOX 6, HPEND 4, XLARM 6, YJBOX 2, YPEND 2, CORNER 4, ACC-POE-60WHS-NA 4 all match; converters and patch cords match by `bom add`.

1. FIXED IN PART (ac99a4ed: an existing Cable Type described as coax / RG59 / EC-Link is the camera's data cable: it takes a switch port and no patch panel; `closet land-all` lands it on the closet's coax switch, a switch whose model or typed box says CLR / CLEER / coax, e.g. `gear add MDF NV-CLR-024-10G`, and keeps CAT6 off it; the BOM buys one NVT NV-ECLK per coax camera, NV-ECLK-PLS for a PoE++ one, unless the Typical keys one. Drop the bom-add EC-Links. Not done: the head-end EC10 module and PACE / eBridge extenders.) GAP Transport over reused cabling has no model: coax cameras need an EC-Link+ at the camera and an EC10 port at the head end; PACE / eBridge pairs ride long existing runs. Plot has no Ethernet-over-coax or extended-Ethernet adapter parts, no coax cable type for a reused RG59 home run, and no way to say "this camera reaches the switch through an EC10". All by `bom add` and description text.
2. GAP One BOM for several sites: the issued BOM totals all three sites; EDC prices each site on its own calculator. A per-site BOM split (by own-site Sheet) would match.
3. GAP Plan PDF images stored upside down: the design's page 1 aerial is placed by a flipped transform; extracting the image needs a flip by hand (known from job 70 area). `sheet plan` straight from the design page with marks redacted would avoid it.
4. GAP Cameras with no plan symbol (4 indoor CD53 inside the office) still need a spot to print on the site plan; a "schedule only, inside building X" placement would be better than a guessed spot.
5. GAP Camera aims: the design draws each cone; nothing reads them for an EDC Visio design PDF with these symbols (`device import --edc-visio` expects coloured dots), so cones were left unaimed.
6. NOTE Existing PLANET / Intellinet switches stay; Plot lists a by-others Aruba switch and UPS per closet (noise).

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (15 Pages). Open items tested again:
- 1 still: EC10, EC-Link+, PACE and eBridge are still bom-add rows; only `gear add NV-CLR-024-10G` (CLEER stand-in) is new and this job does not use it.
- 2 still (one BOM for all three sites).
- 3 still.
- 4 still.
- 5 still (`--edc-visio` reads no cones from these symbols; same as 135 gap 1).

## Re-check Nov 15 on lead d635e3f9
- 1 PARTLY: the 6 coax cameras are now on X1 (existing coax), and EC10s are typed SW24 boxes (`gear add` refuses NV-EC-10; a wall box needs --size). The BOM buys 6 NV-ECLK automatically (bom adds removed), where EDC buys NV-ECLK-PLS (EC-Link+) for all six. `closet land-all` lands none of them on the EC10 ("No closet has data cables waiting"): Devices are placed, closet walls existing. PACE / eBridge pairs are still bom adds.

## Fixes on 2f69ddf5 (lead thread)
- 1 FIXED IN PART: `gear add <closet> NV-EC-10` is accepted (NVT Phybridge EC-Link 10-Port Coax Head-End Switch); `closet land-all` lands the coax cameras on it, even with existing walls and no CAT6 switch; a closet whose coax switches are only EC10 head ends buys NV-ECLK-PLS for every coax camera. Not done: PACE / eBridge pairs.

## Confirmed Nov 15 on lead abf68504 (rebuild thread)
- Confirmed: Lodi's 6 coax cameras land on the two NV-EC-10 boxes (bom adds removed), and the BOM buys 6 NV-ECLK-PLS. Check passes.
- 2 FIXED IN PART (0808ad14): `schedule show <job> bom --site "De Vries Park Family Complex"` counts one site's Devices and its closets' gear alone (a site is a plan's building, else an own-site plan's site words). On this job the three sites add up to the job's BOM part for part. The issued G02 still prints one BOM for the job.
