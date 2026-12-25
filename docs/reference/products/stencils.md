# Official product drawings (stencils, CAD, BIM)

Checked 2026-09-30. Goal: find each maker's own drawings, so Plot's typical details (elevations, wiring diagrams) and floor-plan symbols look right. For each source this file gives the formats, the products, the licence in the maker's words, and whether a copy is in `(kept outside the repo) stencils/`.

## Short answer

- **Schneider used Axis drawings.** The camera art in SE-011 (SEC-O01 to O05, page 95 on) matches Axis's own dimension drawings line for line. See the Schneider section below.
- **2026-10-01: Isaiah approved Axis art in EDC's internal typicals.** `scripts/typical-gen/extract-axis.py` lifts the vector paths of the P3265-LV and TP3202 public dimension drawings into `src/document/typical-gen/symbols/axis-symbols.ts` (the PDFs themselves are not stored).
- **Almost no camera or door maker lets us store or ship their drawings.** Axis, Verkada, i-PRO, Hanwha, Sapling and CADdetails all limit use to personal or non-commercial use, or ban copying outright. Their files are listed, not downloaded.
- **Downloaded:** Bogen's 62 wiring diagrams (PDF plus SVG) and HPE Aruba's Visio symbol set. 27 MB in all.
- **Dimensions are facts, drawings are not.** Plot can read sizes off any datasheet and draw its own art. It should not trace a maker's line work into the app.

## Licence key

| Word | Meaning here |
|---|---|
| Use in drawings | EDC may put it in its own shop drawings |
| Store | a copy may sit in this private repo |
| Ship | it may be bundled inside Plot |

## Cameras

### Axis (not an EDC line, but Schneider used it)

| Source | Formats | Products | Licence | Downloaded |
|---|---|---|---|---|
| Product support page, e.g. https://www.axis.com/products/axis-p3265-lv/support | Dimension drawing PDF (vector, public). CAD drawing DWG (Axis partner login) | Every camera and mount | See quote below. Use in drawings: only with Axis's leave. Store: no. Ship: no | No |
| AXIS Plugin for Autodesk Revit, https://axis.com/tools/plugins/revit | Revit plugin with 3D models | Cameras, mounts | Partner login | No |
| Axis Site Designer | Web tool | Camera layout | Account | No |

Axis's guidelines (https://www.axis.com/legal/trademark-and-copyright-user-guidelines, PDF dated 2021-02-09): "As a rule, Axis does not allow third parties to use its copyrighted materials." "If you are an Axis partner, you are authorized to use the material available for you on the Axis Partner Pages." Not allowed: "Copy, reproduce, further redistribute, or publish any Axis materials" and "Change or create derivative works of Axis materials".

### Verkada (EDC Diamond Partner)

| Source | Formats | Products | Licence | Downloaded |
|---|---|---|---|---|
| https://www.verkada.com/docs/ (560 PDFs on docs.verkada.com) | Datasheets and install guides (PDF). No DWG, DXF, Revit or Visio found | Cameras, AD34, AC41/42/62, AF64, sensors, intercoms | Store: no. Ship: no | No |

Verkada site terms (https://www.verkada.com/terms-of-service/): you will not "store, copy, modify, distribute, or resell any information or material available on the Site" or "use the Site or Site Content for any purpose except for your own personal use". As a Diamond Partner, EDC can ask its Verkada rep for written leave or partner art.

### i-PRO (EDC Sakura Elite Partner)

| Source | Formats | Products | Licence | Downloaded |
|---|---|---|---|---|
| Product page, then Documentation Database, then Image/CAD/BIM, e.g. https://i-pro.com/products_and_solutions/en/media/document/35811 | DXF and PDF CAD drawing per camera, product image ZIP | Most cameras (WV-X, WV-S) | Store: no. Ship: no | No. Files sit on bizpartner.panasonic.net, which returns 403 to scripts |

i-PRO terms (https://i-pro.com/products_and_solutions/en/surveillance/terms): "Duplication, public transmission, distribution, modification, deletion, or reproduction of Content ... without the authorization of the Author is prohibited ... except for printing or storage for personal Use".

### Hanwha Vision

| Source | Formats | Products | Licence | Downloaded |
|---|---|---|---|---|
| Product page downloads, e.g. XND-8083RV: `hvsgmpprdstorage.blob.core.windows.net/pim/CDB/XND-8083RV/CAD_XND-8083RV_210525_Common.dxf` | DXF, PDF CAD, Revit RFA (inch and mm) | Cameras and mounts | Store: personal only. Ship: no | No |
| Hanwha Plugin for Revit, https://hanwhavisionamerica.com/resources/tools/bim-tool/ | Revit plugin, RFA + type catalog | Wisenet cameras | Partner login | No |

Hanwha site policy (https://www.hanwhavision.com/en/?p=6950): "You are free to use all information available on our website for personal use and even save data to your personal computer." "Although Confidential Information may be used for personal use, they may not be linked to another website, and any commercial use is strictly prohibited."

## Access control and door hardware

| Maker | Source | Formats | Licence | Downloaded |
|---|---|---|---|---|
| Brivo | https://resources.brivo.com | Datasheets, install guides (PDF). No CAD, BIM or Visio found | Not checked in detail; nothing to download | No |
| HID | BIMobject (18 products, e.g. EH400-K, VertX V1000) and BIM&Co via ASSA ABLOY Openings Studio | Revit, Archicad | Account needed; BIMobject terms below | No |
| HES, Securitron (ASSA ABLOY) | https://www.hesinnovations.com product pages; ASSA ABLOY Openings Studio BIM (https://www.assaabloy.com/group/en/about-us/openings-studio/bim-objects) | PDF templates and data sheets; Revit via a consultant | Openings Studio: "After your consultant provides you access, you can download" | No |
| Allegion (Schlage, Von Duprin, LCN) | Allegion knowledge base, per the search excerpt of kc.allegion.com (page is 403 to scripts) | Wiring and riser diagrams (PDF) in the Allegion Document Library | Search excerpt: AutoCAD drawings "are proprietary and are not available for distribution" | No |

## Paging, intercom, clocks

| Maker | Source | Formats | Licence | Downloaded |
|---|---|---|---|---|
| **Bogen** | https://www.bogen.com/connectivity-drawings | 62 wiring diagrams, vector PDF, with front-panel art of amps, UTI312, PCM2000, ANS501, speakers and tap settings | No web-content licence found. /terms-and-conditions covers sales only. Each PDF: "For general reference only" and "(c) Bogen Communications, Inc." Use in drawings: ask. Store: kept as private reference. Ship: no | **Yes.** `(kept outside the repo) stencils/bogen/connectivity-drawings/` (PDF), `.../bogen/svg/` (67 SVG pages) |
| Algo | https://www.algosolutions.com product pages and docs.algosolutions.com | Datasheets, guides. No CAD, BIM or Visio found | n/a | No |
| Valcom | https://www.valcom.com | Datasheets and install manuals with dimensions. No CAD found | n/a | No |
| Sapling | https://sapling-inc.com/line-drawings/ | 7 system line drawings (PDF). No DWG or Revit | "download or print portions of the material ... solely for your own non-commercial use" (https://sapling-inc.com/terms-and-conditions/). Store: no | No |
| American Time | https://american-time.com/for-professionals | CSI specs (DOCX), manuals. No CAD found | n/a | No |
| Mitel | VisioCafe `Mitel-Full.zip` (2008, 3300 controllers only, no phones) | VSS | VisioCafe/VSD Grafx: "use of any such material on any other Web site or networked computer environment is prohibited." Store: no | No |

## Network, sensors, boosters

| Maker | Source | Formats | Licence | Downloaded |
|---|---|---|---|---|
| **HPE Aruba** | VisioCafe `HPE-Aruba-Symbols.zip` (1.2 MB): https://www.visiocafe.com/hpe.htm | 10 VSSX: access points, outdoor and remote APs, switches, controllers, client icons | Licensed by HPE "for the creation of diagrams used to document current systems, design new configurations, or to plan installations." "You may not redistribute, sell, decompile, reverse engineer ... Modification of the materials ... is a violation." "The use of any such material on any other Web site or public network service is prohibited." Use in drawings: yes. Store: private only. Ship: no. No SVG made | **Yes.** `(kept outside the repo) stencils/hpe-aruba/HPE-Aruba-Symbols/` |
| HPE Aruba, full set | VisioCafe `HPE-Aruba-Networking.zip` | VSSX, front and rear views of switches and APs | Same licence | No. 78 MB, too big |
| Cisco Meraki | https://www.cisco.com/c/en/us/products/visio-stencil-listing.html, "Security-Cisco Meraki" zip (6 MB, 2019-12-04); topology icons at https://www.cisco.com/c/en/us/about/brand-center/network-topology-icons.html | VSS, EPS, JPG | Cisco: "You may use them freely, but you may not alter them." | No. cisco.com returns 403 to curl; download by hand |
| HALO | ipvideocorp.com, Avigilon datasheets | Datasheets only | n/a | No |
| Wilson | Reseller pages only | No CAD found | n/a | No |

## Generic libraries

| Source | Formats | Licence | Fit |
|---|---|---|---|
| BIMobject (https://business.bimobject.com/terms-of-service-eula) | Revit, DWG, IFC | Account. Professionals may use objects "for inclusion in any drawing, material(s) or project documents". Not allowed: "incorporate any Services into a product or service you provide to a third party". Ship: no | Fine for EDC's own drawings, not for Plot's library |
| CADdetails (https://www.caddetails.com/Content/PDF/TermsOfUse.pdf) | DWG, RFA | "You may not download (other than page caching), reproduce ... except with the express written consent". "Account registration is free and is required". Ship: no | Few security devices anyway |
| ARCAT (https://www.arcat.com) | DWG, RFA, SKP | Click-through licence on download; site returns 403 to scripts, not read | Unknown |
| VisioCafe (https://www.visiocafe.com) | VSS, VSSX | Per-collection; see Aruba and Mitel rows. No Axis, Verkada, Hanwha or Cisco collection | Network rack gear only |

## What Schneider used

- **Camera details (SEC-O01 to O05) use Axis art.** The labels name Axis parts: P3265-LV, P3265-LVE, P3807-PVE, TP3202 and TP3201 recessed mounts, TQ3101-E pendant, TQ5001-E wall mount.
- The camera and mount pictures are small raster images pasted into the sheet (for example 75 by 53 px for the P3265-LV side view). Compared against Axis's public dimension drawings for P3265-LV and TQ3101-E, the outlines are the same: the dome with the ridged base, and the flared pendant cap. Schneider most likely took the Axis DWG through its Axis partner account and cropped the side view.
- Wall, ceiling, conduit, junction box and telecom outlet are Schneider's own simple lines.
- **Floor-plan symbols are Schneider's own.** The legend (SEC-A02) uses boxed letters (JB, PS, ACP, NVR) and simple pictograms for camera, reader, lock, door contact and speaker. None match a maker's stencil.
- **Door details (SEC-L) are Schneider's own** line art: door elevation, device bubbles, and a wiring panel with terminal boxes. No maker art.

## Gaps: where Plot must draw its own

- **Camera side views for elevations** (Verkada, i-PRO, Hanwha). Draw simple outlines from the datasheet sizes already in `verkada-video.md`, `i-pro.md`, `hanwha-vision.md`. Same style as Schneider's own lines.
- **Readers, controllers, intercoms** (Verkada AD34, AC41, Brivo). No CAD anywhere public. Draw boxes to datasheet size with the terminal groups.
- **Door hardware** (strikes, maglocks, REX, contacts). Allegion says no CAD; HES and Securitron only through a consultant. Draw generic outlines.
- **Speakers, horns, clocks, HALO, Wilson antennas.** No CAD. Circles and rectangles to size are enough.
- **Floor-plan symbols.** Keep Plot's own set, like Schneider did. Isaiah's Visio stencils are the style source.
- **Bogen wiring** is the one place Plot can check its generated diagrams against the maker's own drawing. Use the SVGs as a reference while building, not as app art.

## Ask before using any of this in the app

- Written leave from Verkada and i-PRO through EDC's partner reps would unlock their drawings for EDC's own shop drawings. It would still not cover shipping them inside Plot.
- If this repo ever goes public, delete `vendor-art/` (the makers' art, kept here for EDC's own drawings since 2026-10-02) and `(kept outside the repo) stencils/hpe-aruba/` first.
