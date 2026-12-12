# Look pass 5 beside Schneider SE-011 (Nov 10, build c36fea8d, v268)

Three checkers, looks only. Detail and pictures: look5/A.md, look5/B.md, look5/C.md, look5/img/. PDFs judged were stamped 00:23 to 00:26 UTC Nov 10, the issue on c36fea8d.

**Count: 14 EQUAL, 14 WORSE** (pass 4: 12 / 16; pass 3: 11 / 17; pass 2: 7 / 21). No job got worse.

| Job | Verdict | Open faults (high) | Top fault |
|---|---|---|---|
| Avon | WORSE | 7 (0) | blurry fire-plan photo backdrop |
| CPC High Point | EQUAL (was WORSE) | 5 (0) | no room names on plans (source has none) |
| Calvary Old Bridge | WORSE | 7 (1) | B02 scribbled sketch backdrop |
| Camden Academy | WORSE, missing plan only | 4 (0) | short Patching Schedule on a full sheet |
| Cape May Community Center | WORSE, missing plan only | 2 (0) | same |
| Cape May PD | EQUAL | 1 (0) | wall tables in smaller text |
| Cape May Public Works | WORSE, missing plan only | 3 (0) | pole camera named "interior" |
| Cape May Welcome Center | WORSE, missing plan only | 2 (0) | short Patching Schedule |
| Davion | EQUAL | 4 (0) | IDF label over the ACP symbol |
| Englewood Parks | WORSE (close) | 9 (0) | B02 enlarged view blurry, cuts C-1-29 bubble |
| Fort Lee BOE | WORSE | 4 (0) | owner's marked-up scan as backdrop |
| Hazlet Schools | WORSE | 6 (0) | B01 title cut; existing head ends drawn as new boards |
| Hillsdale GGW | EQUAL | 2 (0) | 4.4 pt tag text |
| Kent Place | EQUAL | 4 (0) | seven AMP boxes in one strip |
| Manchester HS | EQUAL | 4 (0) | table-only wall sheet |
| Maria Varisco | EQUAL | 5 (0) | B04 evacuation-plan backdrop |
| Mountainside Schools | EQUAL | 5 (0) | blurry plan on half the sheet |
| Noor-Ul-Iman | EQUAL | 1 (0) | cone over wall dimensions |
| Noor-Ul-Iman Add-on | EQUAL | 2 (0) | indoor cameras on roof photo |
| River Edge | WORSE (close) | 6 (0) | blurred inset on B01 |
| Saddle River | WORSE (close) | 6 (0) | bubbles overlap at the MDF |
| Saint James | EQUAL | 2 (0) | riser uses a third of the sheet |
| Somerset County ES | EQUAL | 4 (0) | "A1,L" cell edge to edge |
| South Amboy | WORSE | 6 (1) | B01 to B03 grey damaged aerial |
| Specialty Steel | WORSE (close) | 5 (0) | blurry scan backdrop |
| St Leos | WORSE | 5 (1) | smeared, watermarked backdrops |
| Watchung Hills | EQUAL (was WORSE) | 3 (0) | room 98 under the key plan |
| YMCA Camp Mason | EQUAL | 1 (0) | bubbles on their symbols |

## Why the 14 are still WORSE
- **Missing plan only (4):** Camden and the three Cape May satellites. The originals have no plan; all four are EQUAL but for that.
- **Backdrop only (7):** Avon, Fort Lee, South Amboy, St Leos, Specialty Steel, River Edge (inset), Englewood (B01, B02 haze and blurry enlarged view). Plain plans to be looked for on ClickUp after 13:40 UTC.
- **Backdrop plus a job fix (3):** Calvary (two bubble styles on B01, lone G02 table column), Hazlet (existing head ends drawn as new boards on G01 to G02), Saddle River (bubble crowd at the MDF).

## Fixed since pass 4
System Diagram switch over the LAN bar on every job; like panels as one box with the tag range (Cape May PD, Hillsdale); CPC walls on one sheet, riser mid sheet; Calvary cones stop at the picture edge; Watchung legend off Devices, casing thin, Cable Schedule one sheet; Specialty Steel blank G01 gone; Englewood legend names, cones, wall sheets; "0.00 A" totals (Fort Lee, Hazlet); TO MDF clear of labels; note box frame line.

## Open faults by owner
- **Schedules and tables (code):** a schedule whose only page is one or two rows still takes a whole sheet: Patching Schedule D01 on Avon, Camden, Community, Welcome, River Edge, Specialty Steel, Somerset; K01 Intercom on Davion; Fort Lee sheet 8, Manchester sheet 7, Mountainside sheets 8 and 9; Englewood Bill of Materials runs eight rows onto G06.
- **Wall and panel layouts (code):** unsurveyed walls print tables only in one narrow column (Englewood G03, Hillsdale, Manchester, Varisco, Noor Add-on, Calvary G02, River Edge G02); tables under a drawn wall in smaller text than the rack's (Cape May PD, Davion G02).
- **Risers (code):** one-closet risers use a third to 60% of the sheet (River Edge, Saint James, Saddle River, Specialty Steel, CPC C01 one row, Avon C01 lower bands); South Amboy C01 Campus Backbone still in the upper 60% and C02 backbone loops to the sheet edge; Mountainside Deerfield trunk thinner, address line names one site.
- **System Diagram (code):** one or two icons on a full sheet (satellites, Avon); Camden labels smaller than Public Works'; Public Works diagram left of center; River Edge no 24 VDC adapter or UPS; Somerset LPS-1-01 missing; "and N more" (Saddle River, Englewood C03); Englewood solar kit with no Cellular Network cloud.
- **Plan tags and bubbles (code):** two bubble styles on Calvary B01 (medium); bubbles 0.3 to 0.38 in (Avon, CPC, Calvary); tight cells "A1,L", "L1+2", "A1,(2)U1" (Somerset, St Leos, Saddle River, Fort Lee, Kent); 4.4 pt tags on Hillsdale, 5.8 pt on Kent Arch D; Camden callout arrowhead on the SOL symbol; bubbles on their symbols (YMCA, Specialty Steel HRN-1-05).
- **Floor plan engine (code):** Englewood B02 enlarged view cuts the C-1-29 bubble and draws no cones (medium, new); Davion B01 IDF label over the ACP symbol; Davion B02 "TO IDF" under arrowheads (new); CPC B02 MDF label twice the height of plan text; Varisco B01 aerial against the frame; Specialty Steel photo leaders through horns; South Amboy B01 to B03 "Color 55" may not print (image still grey in the PDF).
- **Symbols and legend (code):** Kent AMP strip of seven boxes with crossing leaders; Manchester card readers on a grey casing pad (new); Mountainside loose "K" by keypads; Public Works Abbreviations list CR, DC, GB on a one-camera job.
- **Job data, the hub's:** backdrops (above); Saddle River bubbles at the MDF and loose SEE NOTE texts; South Amboy legend names "Equipment" and "Alarm Hub"; St Leos ACP-1-01 on CR-1-01; Specialty Steel VAR-1-02 on HRN-1-06; CPC untagged symbol in the MDF and B01 label boxes; Calvary cones on old cameras; Avon Cable Types (only L6, no A1) and floor-3 tags in the 2nd Floor band; Public Works camera named "interior"; Camden B01 scale with no plan; Hazlet head ends as new boards, loose SEE NOTE, no street address on the cover, PA-1-04 with no line; Englewood riser boxes with no line; indoor cameras on roof photos (Englewood, Varisco B02, Noor Add-on); Fort Lee and Kent tags on room names; Watchung room 98 under the key plan.
