# EDC stencil coverage

Checked 2026-10-01. Question from Isaiah: where can Plot get drawings of the switches, access points and other gear EDC installs? Start point: [bhdicaire/visioStencils](https://github.com/bhdicaire/visioStencils) and its [notes.md](https://github.com/bhdicaire/visioStencils/blob/main/Documents/notes.md), plus [brightmethods/Unifi-Visio-Stencils](https://github.com/brightmethods/Unifi-Visio-Stencils) and [VisioCafe](https://www.visiocafe.com/index.htm).

No vendor file is in this repo. Samples were opened in a scratch folder and thrown away, the same rule as `stencils.md`. Read `stencils.md` (licences per maker) and `stencil-library.md` (what Plot already has) first; this file adds the network, cabling and power side.

## Short answer

- **Network and rack gear is well covered.** Aruba, Cisco Catalyst, Fortinet, Panduit, Leviton, APC, Chatsworth and Tripp Lite all publish true-scale front (often rear) views of their rack gear as Visio stencils. VisioCafe is the best source only for Aruba; for the rest, bhdicaire or the maker's own page is.
- **Floor-plan devices are not.** No maker publishes free stencils for EDC's phones (Mitel, Zoom, Yealink), speakers (Bogen, Valcom, Algo), clocks (Sapling, American Time), HALO, Wilson or Cel-Fi boosters, or intrusion panels. Plot draws those from datasheet sizes, as it already does for Verkada.
- **Most vendor art is not plain Visio geometry.** It is an EMF picture inside each shape, sometimes with photos pasted in. Plot's Visio import (KAL-496) must turn EMF into SVG, not just read Visio lines.
- **Licences:** the bhdicaire repo is public domain, but that covers only his own work. Every vendor file keeps the vendor's terms. HPE and Cisco allow use in drawings but not changes or redistribution. So these stay out of Plot's shipped library unless the licence says otherwise; they are fine for EDC's own drawings and as the size reference for Plot's own art.

## What the bhdicaire repo holds

About 4,500 Visio files, 1 inch on the stencil = 10 inches real (a 19 in rack face is 1.9 in wide). Folders that matter for EDC:

| Folder | EDC-relevant sets |
|---|---|
| Stencils/IT Vendors | Cisco (Catalyst 1000, 9000, Meraki 2021, Meraki security 2019, Wireless 2022, Secure Firewall), HPE Aruba (Wireless 2024, Switches small 2024, Switches large, Gateways), Fortinet 2024 (FortiGate, FortiSwitch, FortiAP, FortiExtender), Ruckus (ICX, APs), Sophos XGS (front and back), Ubiquiti v1.8, UniFi SGNR v0.7b, Poly Pano, Mikrotik, Juniper, Extreme |
| Stencils/Computer Racks | APC NetShelter racks and PDUs (80 files), Panduit (52: racks, cabinets, patch panels, cable managers, faceplates, surface boxes, top views), Tripp Lite (racks, patch panels, UPS, PDUs, switches), Eaton, CyberPower, HellermannTyton, CommScope SYSTIMAX, Legrand |
| Stencils/Electronics | Leviton (40: patch panels, wall plates, cable managers, 110 and 66 blocks), Belden, BlackBox, Corning fiber, Rittal, Premium-Line, Axis (cameras, speakers, coverage shapes), Duncan Miller "Card Access, Intrusion and CCTV", Hikvision, IndigoVision, CCTV generic, EvTrack access control, VRT |
| Stencils/IT Vendors (Legacy) | Chatsworth 2015 (31 sets: racks, cabinets, cable management, runway, wall mount), Bosch BlueDesign 2016, Avaya, old Aruba |
| Stencils/IT Generic | Network 2D Flat, Security devices, Generic Racks |

Missing from it: Middle Atlantic, Vertiv, Yealink, Mitel phones, Bogen, Valcom, Algo, Sapling, American Time, HALO, Wilson, Cel-Fi, DMP, Honeywell.

## Sources per maker

"Fmt" is the file type. "Art" is what is inside, from opening a sample:

- **geometry**: real Visio lines, converts straight to SVG (libvisio `vss2xhtml` works on .vss).
- **EMF**: a vector picture in plain EMF; clean, needs an EMF to SVG step.
- **EMF+**: a vector picture in EMF+ with some small pasted bitmaps (port icons, logos); mostly clean, needs EMF+ support.
- **raster**: photos or PNG icons; usable only as a size and look reference.

| Maker | Source | Fmt | Free | Views | Models seen | Art |
|---|---|---|---|---|---|---|
| HPE Aruba APs | **VisioCafe [HPE-Aruba-Networking.zip](https://www.visiocafe.com/hpe.htm)** (78 MB, posted 2026-09-21; Wireless stencil dated 2026-07-24). Older copy: bh `HPE Aruba Wireless v2024.vss` | VSSX | Yes | front (face), back | 214 shapes, AP-11 to AP-765, incl. EDC's AP-635 and AP-735. The bh copy stops at AP-679 | EMF+, with shape data filled in (Manufacturer HPE, PartNumber AP-615 …) |
| HPE Aruba switches | Same VisioCafe zip (Switches small, 2025-07-08; Switches large). Older: bh `HPE Aruba Switches small v2024.vss` | VSSX | Yes | front, rear | 390 shapes: CX 6000, 6100, 6200F/M, 6300F/L/M, 8100, 8360, 10040, 2930F/M, Instant On 1430 to 1960 | EMF+, shape data filled |
| HPE Aruba (draw.io) | `jgraph/drawio` `stencils/rack/hpe_aruba/switches.xml`, `gateways_controllers.xml` | XML | Yes, Apache 2.0, shippable | front, rear | 2530, 2930F, 5400R, 6300M PSU, 7000/9000 gateways | geometry |
| Cisco Meraki | bh `CISCO Meraki v2021.vss`; current zip on [cisco.com stencil listing](https://www.cisco.com/c/en/us/products/visio-stencil-listing.html) (403 to scripts, download by hand) | VSS | Yes | front, some rear | MR18 to MR84, MS220 to MS425, MX, MV21/71. No CW916x, MS130, MS390 | raster (512 px photos in EMF+) |
| Cisco Catalyst | bh `Cisco Catalyst 9000 v2022.vss`, `CISCO Catalyst 1000 v2021.vss` | VSS | Yes | front, rear | C9200, C9200L, C9300, C9300L, network modules | EMF+ |
| Cisco wireless | bh `CISCO Wireless v2022.vss` | VSS | Yes | front, rear, side | AIR-AP 1852/2802/3802, controllers (old) | raster (175 px) |
| Fortinet | bh `Fortinet FortiSwitch/FortiGate/FortiAP v2024.vss`; [icon library](https://www.fortinet.com/resources/icon-library) for logical icons | VSS | Yes | front, some rear | FSW-108 to 448, FG entry to chassis, FAP 23J to U43x | EMF (plain, cleanest of all) |
| Ubiquiti UniFi | [brightmethods/Unifi-Visio-Stencils](https://github.com/brightmethods/Unifi-Visio-Stencils) (2024-11) | VSSX | GPL-3 | front only | UDM Pro Max, UNVR Pro, USW Aggregation/Pro Agg, Pro Max 16/24/48 PoE, Flex 2.5G | raster (PNG photos, 627 px wide) |
| Ubiquiti UniFi | bh `UniFi SGNR v0.7b.vssx`, `Ubiquiti (Unknown third party) v1.8.vssx` | VSSX | Yes, unknown author | front | US-8 to US-48, USW-24/48(-PoE), USW-Pro, USW-Aggregation, UAP-AC-Lite, EdgeRouter | SGNR: EMF+ with many bitmaps; v1.8: PNG |
| Sophos | bh `Sophos XGS ... Front/Back v2021.vss` | VSS | Yes | front, back | XGS 87 to 6500 | geometry |
| Panduit | bh `Computer Racks/Panduit *.vss`; current: [stand-alone shape catalog](https://www.panduit.com/en/support/tools/visio.html) (170 MB zip) | VSS | Yes | front, right, top for racks, cabinets, zone boxes | R2P/R4P racks, CMR/NRV/PEV cable managers, CP/CPP patch panels, MiniCom faceplates, surface boxes, Net-Access cabinets | Rack Products: geometry. Patch panels, cable managers: EMF+ |
| Leviton | [Leviton Visio page](https://leviton.com/support/resources/product-support/network-solutions/visio-stencils), 40 zips, still served | VSS | Yes | front, some side | 49255/69270/5G596 QuickPort panels, 41080/42080/43080 wall plates, 41089 surface boxes, Versiduct managers, 110 and 66 blocks | EMF+ |
| Chatsworth (CPI) | bh `IT Vendors (Legacy)/Chatsworth * v2015.vss` (31 sets). CPI's own page now 404 | VSS | Yes | front | 55053 two-post, 46353 four-post, 11729/11730/30091-3 vertical and horizontal managers, wall mount, runway | EMF (plain) |
| APC | bh `Computer Racks/APC *.vss` (NetShelter SX/SV, PDUs, ATS) | VSS | Yes | front, rear, side with and without panels, top, frame | AR3100 to AR3357, AP79xx/AP86xx/AP88xx PDUs | geometry, very detailed |
| Tripp Lite (Eaton) | bh `Computer Racks/Tripp Lite *.vss/.vssx` (2014 to 2024) | VSS, VSSX | Yes | front, rear, top | N052/N252/N254 patch panels, SmartRack, SMART/SM UPS, PDUs | EMF+, shape data in the 2023 VSSX sets (PartNumber, RackUnits, Manufacturer) |
| draw.io Rack (already in Plot) | `vendor/drawio/rack-general.xml` | XML | Apache 2.0 | front | generic racks, 24/48/96 port patch panels, generic switches, servers | geometry |
| Poly | bh `polycom pano v2020.vss` | VSS | Yes | front | Pano only (no phones) | raster |
| Bosch | bh `Bosch – BlueDesign v2016.vss`; VisioCafe [bosch.htm](https://www.visiocafe.com/bosch.htm) | VSS | Yes | icon | MAP5000 panel, B-series detectors, Flexidome, Autodome, Praesideo, AMC2 | raster (PNG icons) |
| Plan symbols | bh `Card Access, Intrusion and CCTV (Duncan Miller) v2013.vss`, based on SIA CAD symbols | VSS | Yes, no licence stated | plan symbol | 44: reader, keypad, motion, glass break, panel, camera fixed/PTZ, intercom, electric lock, exit device, REX button, power transfer hinge | geometry |
| Generic logical icons | [ecceman/affinity](https://github.com/ecceman/affinity) | SVG | Unlicense, shippable | icon | switch, router, firewall, AP, phone, server | SVG |
| Vertiv | [ShapeSource](https://www.shapesource.com/vertiv) | VSS | Free with account | front | Liebert GXT5, ITA2, VR racks | not opened |
| Middle Atlantic | middleatlantic.com product pages (Revit, CAD, Visio per product) | DWG, VSS | Account | front | racks, shelves, power | not opened |

## VisioCafe

[VisioCafe](https://www.visiocafe.com/index.htm) is run by VSD Grafx, who draw the stencils for the makers. Checked every collection page on 2026-10-01 (downloads need a browser-style referer; a bare request gets a captcha page).

| Collection | Date | Use for EDC |
|---|---|---|
| HPE / Aruba ([hpe.htm](https://www.visiocafe.com/hpe.htm)) | 2026-09-21 | **Best Aruba source.** Six VSSX: Wireless, Switches small and large, Gateways and Controllers, Security, EdgeConnect |
| Eaton ([eaton.htm](https://www.visiocafe.com/eaton.htm)) | 2022-02-03 | UPS, power distribution, racks. Tripp Lite is now Eaton but its sets are not here; use bh |
| Dell ([dell.htm](https://www.visiocafe.com/dell.htm)) | 2025-05-07 | Racks, UPS, PDU, networking, servers. Only if a job has Dell servers |
| ServerTech, Enlogic, Minkels | 2012 to 2014 | PDUs and racks; EDC does not name these makers |
| Bosch Security BlueDesign ([bosch.htm](https://www.visiocafe.com/bosch.htm)) | 2016 | Same file as bh: PNG icons of panels, cameras, speakers |
| Mitel ([various.htm](https://www.visiocafe.com/various.htm)) | 2008 | 3300 controllers only, no phones |
| Aerohive | 2011 | Old APs (now Extreme) |

**Not on VisioCafe:** Cisco, Meraki, APC, Panduit, Fortinet (only a 2005 user set), Chatsworth, Middle Atlantic, Ubiquiti, Poly, Yealink.

**Where VisioCafe beats the other two:** only for HPE Aruba. It has the 2026 set with AP-7xx and current CX switches, filled-in shape data, and rear views; bhdicaire's copy is two years older and brightmethods has no Aruba at all. For Cisco, Fortinet, Panduit, Leviton, APC, Chatsworth and Tripp Lite, bhdicaire (or the maker's own page) is the only free source. For Ubiquiti, brightmethods has the newest models (UDM Pro Max, Pro Max switches) but only as photos; bhdicaire's SGNR set covers older USW models with partly vector art.

## Coverage by EDC line

"Plot has" means something already in `stencil-library.md` or the shipped draw.io sets.

| EDC line | Product types | Best source per maker | Views | Format | Quality | Plot has |
|---|---|---|---|---|---|---|
| Wired and Wi-Fi networks | Access points | Aruba: VisioCafe. Meraki: Cisco's own Meraki zip, by hand. Fortinet: bh FortiAP. Ubiquiti: none current | front, back | VSSX, VSS | Aruba good (EMF+). Meraki photos, old models. FortiAP clean vector | No |
| Wired and Wi-Fi networks | Switches | Aruba: VisioCafe. Cisco: bh Catalyst 9000/1000. Meraki: Cisco zip. Fortinet: bh FortiSwitch. Ubiquiti: brightmethods (new, photo) or bh SGNR (older, partly vector) | front, rear | VSSX, VSS | Aruba, Catalyst good. FortiSwitch best. Meraki and UniFi photos | Generic switch only (draw.io Rack) |
| Enterprise IT, cybersecurity | Firewalls, routers | Fortinet: bh FortiGate. Sophos: bh XGS front/back. Meraki MX: Cisco zip. Cisco: bh Secure Firewall | front, rear | VSS | FortiGate clean vector, Sophos native vector | No |
| Enterprise IT | Servers, UPS, PDUs | APC: bh Computer Racks. Tripp Lite: bh. Eaton: VisioCafe. Vertiv: ShapeSource. Dell: VisioCafe | front, rear, top | VSS, VSSX | APC excellent native vector. Tripp Lite good with shape data | Generic servers (draw.io Rack) |
| Structured cabling | Racks, cabinets | APC NetShelter, Panduit R2P/R4P, Chatsworth 2015, Tripp Lite SmartRack. Middle Atlantic: maker site, account | front, side, rear, top | VSS | APC and Panduit racks native vector. Chatsworth plain EMF | Generic 12U to 48U (draw.io Rack) |
| Structured cabling | Patch panels, cable managers | Panduit (maker catalog), Leviton (maker page), Chatsworth, Tripp Lite | front, some rear | VSS | Good EMF+, true 19 in scale | Generic 24/48/96 port (draw.io Rack) |
| Structured cabling | Outlets, wall plates, surface boxes | Leviton Wallplates and Housings, Panduit MiniCom and Surface Mount Boxes | front, side | VSS | Small EMF+ shapes | No |
| VoIP phones | Desk phones | None for Mitel, Zoom, Yealink. Poly only Pano. draw.io and affinity have generic phone icons | icon | XML, SVG | Generic only | No |
| Video surveillance | Cameras, NVR | Verkada and Axis already in Plot. bh has Axis, Hikvision, IndigoVision, Bosch icons. UniFi NVR Pro in brightmethods | front, side | VSS | Plot's own set is better | **Yes** (Verkada, Axis) |
| Access control | Readers, controllers, locks | Plot's own set. Plan symbols: Duncan Miller (SIA style) | front, side, plan | VSS | Duncan Miller clean plan symbols | **Yes** (Verkada, Schlage, Allegion, ASSA ABLOY) |
| Alarm monitoring | Intrusion panels, sensors | Bosch BlueDesign icons only. Duncan Miller plan symbols for motion and glass break. No DMP or Honeywell | icon, plan | VSS | Raster icons | DS160, FG-1625, contacts only |
| Cellular repeaters | Booster, donor and inside antennas | None (Wilson, Cel-Fi) | none | none | none | No |
| Lockdown (LENS) | Strobes, buttons, signs | None; EDC's own product | none | none | none | No |
| Environmental sensors | HALO, Verkada SV | None for HALO | none | none | none | Verkada SV2x (drawn) |
| Paging | Speakers, horns, amps | None for Bogen, Valcom, Algo. Bogen wiring PDFs are a reference (`stencils.md`). Axis speakers in bh are coverage pictograms | none | none | none | Verkada BZ11, NS speakers |
| Bells and clocks | Clocks, controllers | None (Sapling, American Time, Bogen) | none | none | none | No |

## Gaps: no free stencil anywhere

- **Phones:** Mitel 6900, Zoom phones, Yealink, Poly desk phones. Searched maker sites, VisioCafe and bh.
- **Paging and intercom:** Bogen (Nyquist, speakers, amps), Valcom, Algo.
- **Clocks and bells:** Sapling, American Time, Bogen clock controllers.
- **HALO** sensors, **Wilson / weBoost** and **Cel-Fi** boosters and antennas, **LENS** devices.
- **Intrusion:** DMP, Honeywell Vista, Bosch B-series panels (Bosch has only PNG icons).
- **Meraki current models** (CW9172, CW916x, MS130, MS390, current MX): Cisco's official Meraki zip may have them, but cisco.com blocks scripts. Download it by hand and check before drawing.
- **Middle Atlantic** racks: on the maker's product pages behind an account.

For all of these, draw from the datasheet sizes, the `drawn` method in `stencil-library.md`. Most are a box or a disk on a wall or ceiling, so this is cheap.

## Bring in first

Ranked by how often EDC puts the thing on a drawing. Every school job has APs on every floor and an IDF rack elevation; phones and speakers come next but have no source.

1. **HPE Aruba APs and switches, VisioCafe 2026 set.** One zip covers EDC's AP-635/735 and the CX switches in the IDF, front and back, with part numbers already in the shape data. Best quality and newest of anything found.
2. **Panduit and Leviton patch panels, cable managers and wall plates** (maker pages). Every IDF elevation and every outlet detail. True 19 in scale, EMF+ art.
3. **APC NetShelter racks and PDUs, plus Panduit R2P/R4P racks** (bh). Native Visio geometry with front, side, rear and top views, so they convert straight to SVG and give the rack elevation its frame.
4. **Cisco Catalyst 9200/9300 and Meraki** (bh Catalyst; Cisco's Meraki zip by hand). Second network vendor on EDC's partner list. Meraki in bh is old and photo-based, so for MR/CW APs Plot should draw from the datasheet sizes already in `cisco-meraki.md`.
5. **Fortinet FortiSwitch, FortiGate and FortiAP** (bh 2024). The cleanest art of all (plain EMF), and FortiGate covers the firewall line.

Then: Tripp Lite UPS and PDUs (shape data), Chatsworth racks and managers, Sophos XGS, Ubiquiti (photo only, use as size reference). Draw-your-own next: phone, ceiling speaker, wall clock, HALO, booster antenna.

## What Plot needs to import these

- **Three kinds of art.** Native geometry (APC, Sophos, Panduit Rack Products, Duncan Miller) converts with libvisio `vss2xhtml` today. EMF pictures (Fortinet, Chatsworth) and EMF+ pictures (Aruba, Cisco Catalyst, Panduit panels, Leviton, Tripp Lite) need an EMF to SVG converter such as libemf2svg or Inkscape; neither is on the Cloud VM, and its LibreOffice cannot open EMF. Raster (Meraki 2021, Cisco Wireless, brightmethods UniFi, Bosch, VRT, Poly) gives a size and a look, nothing more.
- **Scale.** All network sets are drawn 1 in = 10 in. A rack face is 1.9 in wide on the stencil. Plot can read real size off the master's width and height.
- **Shape data.** Only the VisioCafe Aruba 2026 sets, Tripp Lite 2023 and EvTrack carry it (Manufacturer, PartNumber, ProductNumber, RackUnits, ports). The rest carry none, so Plot needs its own model table, like `PRODUCT_MODELS`.
- **Views come as separate shapes** named "front", "rear"/"back", "side", "top". The importer should group them by part number into one Plot stencil with several views.

## Licence notes

- bhdicaire/visioStencils: Unlicense for the collection, but each vendor file keeps its own terms.
- brightmethods/Unifi-Visio-Stencils: GPL-3. The art is Ubiquiti product photos, so Ubiquiti's rights apply too. Reference only.
- VisioCafe (HPE readme): licensed "for the creation of diagrams used to document current systems, design new configurations, or to plan installations"; no redistribution and no modification. Fine for EDC's drawings, not for Plot's shipped library.
- Cisco: "You may use them freely, but you may not alter them."
- Panduit, Leviton, Fortinet, APC, Chatsworth, Tripp Lite: not checked in detail; treat like HPE until checked.
- Shippable inside Plot: draw.io Rack sets (Apache 2.0, includes some Aruba and old Cisco gear) and ecceman/affinity (Unlicense).
