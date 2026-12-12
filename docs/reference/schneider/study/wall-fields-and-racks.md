# Wall fields, racks, panel layouts and telecom rooms

What Schneider draws for the closet side of a security job, and how Plot could build it fast.

Sources: the Schneider PDFs in the August 2026 sweep (see `docs/reference/schneider/README.md`). Page numbers are PDF pages, not sheet numbers. Crops are in `img/racks/`.

## Short version

- Every Schneider job has **wall layouts** (they also call them wallfield layouts). A wall layout is a front view of a fire-rated plywood sheet with the enclosures on it. It sits in Section G.
- Most jobs also have **panel layouts** (enclosure layouts). A panel layout is the inside of one enclosure: boards, power supplies, terminal strips. It sits in Section H. One panel type is reused for many enclosures.
- **Rack elevations** show up when the security job owns a rack or a server cabinet, or when the telecom package is Schneider's too (Rock Center Hotel SE-014).
- **Enclosure schedules** and **board schedules** are tables that tie it all together: enclosure tag, room, part number, panel type, and which sheet shows it.
- The same tag runs through the plan, the riser, the wall layout, the panel layout and the schedules. Example: `ACP-C-01` sits in `IT Room C-10` on the riser, on wall layout SEC-G02, on panel layout SEC-H03, and on the enclosure schedule SEC-G01.
- Schneider's own sets drift. The Rock Center enclosure schedule points two enclosures at the wrong panel type. A wall layout bubble says 4 where the key says 3. Plot can end that by drawing all of these from one set of Devices.

## Inventory

| Job | Sheet | Title | What it is | PDF page |
|---|---|---|---|---|
| RCH SE-011 security Rev 2 (2025-05-06) | SEC-G01 | Enclosure Schedule | Table of 19 enclosures: floor, room, tag, description, part number, panel type, panel layout sheet | 36 |
| RCH SE-011 | SEC-G02 | Wall Layouts | Wall layout IT Room C-10 (4 enclosures on 2 plywood sheets), wall layout IT/FA 7-11 | 37 |
| RCH SE-011 | SEC-G03 | Wall Layouts | Tele CL 32-11, EMR 35-03, and a typical with tag `ACP-YY-EL` | 38 |
| RCH SE-011 | SEC-G04 | Rack Elevations | MDF 4-03 server cabinet (45U) and a wall-mounted 22U AOR intercom rack, front and side view | 39 |
| RCH SE-011 | SEC-G05 | Wall Layouts | Typical Wall Layout Detail B (lock power `LPS-YY-01`, "typical for" list) and MDF 4-03. Missing from the drawing list. | 40 |
| RCH SE-011 | SEC-H01 | ACS Board Schedule | Every access board: room, enclosure, board tag (`GW-C-01`), part, wiring typical, powered by, output, address | 41 |
| RCH SE-011 | SEC-H02 | Power Supply and Distribution Board Schedules | Power supplies and distribution boards per enclosure, output volts, fire alarm tie-in, DIP switches | 42 |
| RCH SE-011 | SEC-H03 to H14 | Panel Layouts | Panel Types A to N, G1, G2. Door view plus backplate view, termination table, terminal-block wiring | 43 to 54 |
| RCH SE-014 telecom Rev 1 (2025-01-24) | SE-T-B01 | Cellar IT Room C-10 Coordination Layout | Enlarged room plan on the architect plan: four service-provider racks, ACP zone with door clearance | 4 |
| RCH SE-014 | SE-T-B02 | 4th Floor MDF Room Coordination Layout | Enlarged MDF plan: racks, ACP zone, satellite gear, 110 blocks | 5 |
| RCH SE-014 | SE-T-B17 to B19 | IDF Rooms Coordination Layout | Part plans of each IDF at 1/2" = 1'-0": IDF rack, ACP or LSP footprint, clearance, trough | 6 to 8 |
| RCH SE-014 | T-200 to T-202 | Engineer's telecom elevations | The design engineer's 60 x 36 in sheets, bound in for reference: backboard and rack specs | 9 to 11 |
| RCH SE-014 | SE-T-G01 to G05 | Rack Elevations | IDF and MDF racks: 40U wall-mount racks and 45U two-post racks, patch panels sandwiched with switches, typicals | 12 to 16 |
| RCH IDF Room Coordination Rev 1 (2024-08-02) | SE-T-B01, B02, B17 to B19 | Coordination layouts | Earlier issue of the same five room plans | 1 to 5 |
| RCH AV SE-015 (Elyon Systems, 2024-05-30) | 13/16 to 16/16 | Rack Elevation | AV racks with photo-style equipment faces and IDs like `MUL-001`, `SWI-002` | 15 to 18 |
| 550 Madison Rev 2 submittal (2021-04-28) | SEC-G01 to G04 | Wallfield Layouts Sheet 1 to 4 | Three wall layouts per sheet. AMAG enclosures, Altronix supplies, top trough. Current table plus "ACP Enclosure Contents" | 22 to 25 |
| 550 Madison | SEC-G06 | Rack Elevation Detail | Telecom Meet Me Room 5-18, Rack A-2: two servers and a KVM on a 45U floor rack, 42" and 84" dimensions, power table | 27 |
| 550 Madison for-review set (2021-03-19) | SEC-G01 to G06 | Same as above | Earlier issue | 21 to 26 |
| Columbia Site O Rev 4 (2024-03-01) | SEC-G01 | Security Wallfield Layouts | Typical wall layouts A, B, C, each with "typical for the following locations" | 45 |
| Columbia Site O | SEC-H01 to H03 | Security Panel Layouts | AMAG panels: backplate with controller, power supply, transformer. Two or three per sheet | 46 to 48 |
| Columbia Site O | SEC-I02 | Access Control Schedules | Enclosure, board, power supply and distribution schedules on one sheet | 50 |
| Galaxy Core and Shell Rev 3 (2023-04-26) | SEC-G02 to G10 | Security Wallfield Layouts | Wall layouts A to O for rooms like `SDF-20-TRE`. Typicals use `310-PYY-FZZ` with a YY/ZZ list | 60 to 68 |
| Galaxy Core and Shell | SEC-H01 to H20 | Security Enclosure Layouts | Lenel panel types with door and backplate views | 69 to 88 |
| Galaxy Core and Shell | SEC-I22 and on | ACS Schedule | Enclosure schedule, then board schedules | 110 to 116 |
| Galaxy Fitout 1 (2022-11-04) | SEC-G01-P1, G02-P1, H01-P1 to H03-P1 | Wallfield and Enclosure Layouts | Two telecom rooms, four panel types | 9 to 14 |
| Galaxy Fitout 2 (2023-08-04) | SEC-G01-P2 to G03-P2, H01-P2 to H08-P2 | Wallfield and Enclosure Layouts | Rooms 3W.TR to 5E.TR. Core-and-shell enclosures drawn dotted | 13 to 23 |
| Galaxy Fitout 3A (2022-12-07) | SEC-G01-P3A, G02-P3A, H01 to H06 | Wallfield and Enclosure Layouts | Same pattern | 11 to 18 |
| Galaxy Fitout 4 | SEC-G01-P4 to G03-P4, H01-P4 to H08-P4 | Wallfield and Enclosure Layouts | Same pattern | 11 to 21 |
| Galaxy Fitout 1 to 4 | SEC-B sheets | Floor plans | An `ACP` box drawn inside the telecom room, with a leader listing enclosure tags | Fitout 2 p6 to 11, and so on |

Every Schneider sheet here is ANSI B (11 x 17 in). The title block says Drawing Scale "None". The engineer's T-200 sheets are the only true-scale elevations.

## Anatomy of each kind

### Wall layout (wallfield)

![RCH SEC-G02, wall layout IT Room C-10](img/racks/rch-g02-wall-layout-it-c10.jpg)

- **Title** over each detail: "Wall Layout IT Room C-10". The room name matches the riser and the enclosure schedule.
- **Plywood.** A light grey box labeled "Fire-rated Plywood, 8'x4'(HxW)(by others)". Big rooms get two sheets side by side. 550 Madison has one 8'x5' sheet.
- **Enclosures.** Plain rectangles, roughly to size. Tag at the top (`ACP-C-01`). Key bubble in the middle. Size text in a corner: `36"x30"x6.5"(HxWxD)`.
- **Pathways.** A 4" x 4" wiring trough (vertical at RCH and Galaxy, across the top at 550 Madison). 2" EMT nipples from each enclosure to the trough. "Incoming Security Cables" arrows at the top.
- **By others.** Incoming 120VAC conduit with junction boxes on the left, a fire alarm tie-in box, a "N.C. dry contact fire-tie". Each is labeled "(by others)".
- **Dimensions.** RCH gives overall height and width of the group (6'-2", 4'-1 5/8") and "2" (Typ.)" gaps. 550 Madison gives none.
- **Key** under the drawing: bubble, then "Maker, Description, Part number". Example: "LifeSafety Power, Unified Enclosure, FPO150/250-2C82D8PE8M3".
- **Current table**: Equipment, Current (A), Total. RCH IT Room C-10 totals 16.5 A. This is what the electrician needs.
- **Contents table** (550 Madison only): "ACP Enclosure Contents: M2150-8DBC, M2150-AC8/4".
- **Note**: "See SEC-H series for enclosure details."
- **Typicals.** One drawing stands in for many rooms. RCH uses `LPS-YY-01` and "Typical for: 11th IT/FA – LPS-11-01, 21st IT/FA – LPS-22-01". Galaxy uses `310-PYY-FZZ` and a list like "SDF-5-TRE (YY=37, ZZ=05)". Columbia says "Typical for the following locations".
- **Phase ghosts.** Galaxy draws the other package's enclosures as dotted boxes: "Dotted lines represent space needed for Fitout enclosures."
- **Network count.** Galaxy writes it on the enclosure: "(1) LNL-X3300, (1) Netlink NLX, (2) Network Drops Total".

![550 Madison SEC-G01, wallfield SC2-48](img/racks/550m-g01-wallfield-sc2-48.jpg)
![Galaxy SEC-G03, typical wall layout E](img/racks/galaxy-g03-typical-wall-layout-e.jpg)

### Rack elevation

![RCH SE-014 SE-T-G03, 40U wall rack](img/racks/rch-se014-tg03-wall-rack-sandwich.jpg)

- **Front view** of one rack. Side view only when depth matters (RCH AOR wall rack, 1'-0" deep).
- **Rack units numbered** 1 at the bottom, up to 22, 40 or 45. SE-014 prints the numbers on both rails in orange. SE-011 prints them in a column beside the cabinet.
- **Items** are white bars the height of their U count. Each has a key bubble and a short name: "Patch Panel, 24P, CAT6", "Network Switch", "Cable Manager", "Fiber Enclosure", "UPS".
- **Key** below: "Belden, Patch Panel 24-Port CAT6, RV6PPF1U24BK". Key numbers are fixed across the whole set. Item 7 is always the CAT6 patch panel, even on a sheet with no item 6.
- **U brackets** ("6RU", "4RU") and item sizes (`1.7" x 17.7" x 28.4"`) appear on some sheets.
- **Mounting.** Wall racks sit on the plywood box. 550 Madison dimensions a floor rack: 84" tall, a server 42" above the floor, "Reserved for Spare Equipment", "UPS (By Others)", "PDU (By Others)".
- **Closed cabinets.** SE-T-G01 draws the cabinet door, then a dashed callout to the rack inside.
- **Service-provider racks** are drawn empty: "Reserved for Service Provider equipment".
- **Power table** (550 Madison): Equipment, MAX Power Draw, total 21.05 A at 120 VAC.
- **Typicals**: "Typical Rack Elevation Detail B", "typical for the following floors".
- **The key fact for Plot.** RCH racks follow one rule: a 48-port switch between two 24-port patch panels. The note says Extell IT agreed to this "sandwiching" at a network meeting. Another note says an extra 24-port panel and switch were added "due to access control panel network requirement". So the rack contents come straight from the count of network drops.
- **AV racks** (Elyon) draw photo-style faces and label items with IDs like `MUL-001`. Same idea, richer art.

![RCH SEC-G04, MDF server cabinet and AOR wall rack](img/racks/rch-g04-rack-elevations.jpg)
![550 Madison SEC-G06, server rack](img/racks/550m-g06-server-rack.jpg)
![RCH AV rack faces (Elyon)](img/racks/rch-av-elyon-rack-faces.jpg)

### Panel layout (enclosure layout)

![RCH SEC-H03, Panel Type A](img/racks/rch-h03-panel-layout-type-a.jpg)

- **Title**: "Panel Type A – Layout Details (ACP-C-01)". The letter is the type. The tag in brackets is the example enclosure, or a placeholder like `ACP-YY-EL` or `310-PYY-FZZ`.
- **Two views** for LifeSafety enclosures (RCH, Galaxy): the door and the backplate, side by side. AMAG at Columbia is one backplate view.
- **Parts**: power supplies (`LPS1-C-01`, `DPS1-C-01`), distribution modules (`LPS1-C-01-PDB1`), boards in lettered positions A to P, double-level terminal blocks, wire troughs, "Space Reserve for Batteries" hatched.
- **Termination schedule** on the sheet: Position, Device Name (`GW-C-01`), LPS termination, Port.
- **Typical terminal blocks** (T1 to T5) and a small wiring diagram from gateway to terminal to field device.
- **Key** list, and "See SEC-I series for termination details".
- Columbia's version is much simpler: a box, three or four part boxes with tags, and a Components list.

![Columbia SEC-H01, AMAG panel layout](img/racks/columbia-h01-panel-layout-amag.jpg)

### Enclosure schedule and board schedules

![RCH SEC-H01, ACS board schedule](img/racks/rch-h01-board-schedule.jpg)

- **Enclosure schedule** (RCH SEC-G01): Floor C(M), Location, Enclosure Name, Description, Enclosure Part Number, Panel Type, Panel Layout Drawing, Notes. "C(M)" is construction floor with marketing floor in brackets, like `17(18)`.
- Columbia and Galaxy use a short form: Location, Enclosure Name, Description, Type (Unified, LPS, TPS).
- **ACS board schedule**: Location, Enclosure, Board Name, Part Number, Typical Wiring Detail, Powered By, Power From Output, Board Address. At RCH the gateways are "Powered By: Network Switch", output "POE". Each one is a network drop.
- **Power supply board schedule**: board, part, wiring typical, output voltage, fire alarm tie-in, DIP switch settings.
- **Distribution board schedule**: board, part, term detail, powered by, fire alarm tie-in.
- Columbia puts all four tables on one sheet. RCH spreads them over G01, H01 and H02.

### Telecom room plan (coordination layout)

![RCH SE-T-B01, IT Room C-10 coordination](img/racks/rch-se014-tb01-it-room-coordination.jpg)
![RCH SE-T-B19, IDF part plans](img/racks/rch-se014-tb19-idf-part-plans.jpg)

- An **enlarged plan** of one room, cut from the architect plan. The IDF part plans say "SCALE: 1/2" = 1'-0"".
- Racks drawn as boxes with their names ("SP RACK 1", "IDF RACK"). Rack swing and door swing shown.
- The ACP zone is a blue rectangle on the wall with a hatched zone in front: "Space for ACPs, Door Clearance", 2'-6" to 3'-1" deep. On IDF plans the blue box is labeled `ACP` or `LSP`.
- Dimensions to walls and between items: 2', 1'-8", 8", 6.5".
- Notes carry the wall-space rule: "Access Control Panels and Lock Power Panels required 4 feet height of wall spaces … Lock Power Panels required 2 feet". Other trades are labeled: "Other trade pipe", "Electrical by EC", "Wire Trough".
- RCH bound the engineer's T-200 sheets in the same set. They give the rules Schneider follows: 3/4" A/C fire-rated plywood painted on all sides, mounted 6" above the floor; wall rack bottom 1" above the floor; a dedicated 20 A quad receptacle on the backboard.

## What is common and what varies

**Common on every job**

- Plywood backboard, "by others", with a wiring trough, 2" EMT nipples, 120VAC in, fire alarm tie-in.
- One wall layout per room, titled with the room name used on the riser.
- Enclosures drawn as labeled rectangles with an HxWxD size. A key list of maker, description, part number.
- Enclosure tags on a floor-based pattern: `ACP-C-01`, `ACP-SC2-01`, `310-P39-F06`. Boards and supplies take the enclosure's suffix: `GW-C-01`, `LPS1-C-01`, `SC1-26-01`.
- Typicals with placeholder floors (`YY`) and a "typical for" list.
- A current table per wall.
- Panel types reused across enclosures. Enclosure schedule points each enclosure at its panel type sheet.
- Racks: front view, U numbers, labeled bars, key list, U brackets.
- Heavy revision clouds and deltas. These sheets change a lot between issues.

**Varies by job**

- Hardware family. RCH and Galaxy use LifeSafety Power unified enclosures with VingCard or Lenel boards. 550 Madison and Columbia use AMAG enclosures with Altronix supplies.
- Trough position (side or top), dimensions (full at RCH, none at 550 Madison), and whether there is a contents table.
- Tag grammar. Galaxy uses `310-PYY-FZZ` (building, panel, floor). Galaxy fitout adds a letter: `310H-P11-F03-B`.
- Whether racks are in the security set at all. RCH SE-011 and 550 Madison include one or two. RCH SE-014 is a whole telecom rack package. Galaxy and Columbia have none.
- Rack models: 45U two-post relay rack, 40U heavy-duty wall rack, 22U open wall rack, 45U cabinet.
- How much of the board detail is drawn. RCH panel layouts carry termination tables and wiring. Columbia's are a box with three parts.
- Floor naming. RCH writes construction and marketing floors, `27(28)`.

## How they tie to plans and risers

![Galaxy fitout floor plan, ACP in 3W.TR](img/racks/galaxy-p2-plan-acp-in-tr.jpg)
![RCH SEC-C01 riser, room boxes](img/racks/rch-c01-riser-room-boxes.jpg)

- **Floor plan.** Galaxy draws a small `ACP` box on the wall of the telecom room with a leader to the enclosure tags (`310-P20-F03`, `310-P21-F03`). Door bubbles on the same plan name the lock and wiring typical. RCH SE-011 floor plans do not print ACP tags as text; the enlarged room plans in SE-014 do the job instead.
- **Riser.** Each closet is a dashed box titled with the room name ("IT Room (C-10)", "MDF (4-03)"). Inside: PP (patch panel), SW (by others), ACP, and sometimes ACS and NVR servers. Cable counts come in from the floors: "(27) A1" into the patch panel, "(52) A1" into the ACP. The wall layout and rack elevation are the front view of that same box.
- **Point schedule.** Each door row names its termination enclosure (`ACP-C-01`), board (`GW-C-01`) and lock power output (`LPS1-C-01-PDB1`). So door Devices on the plan already point at a panel.
- **Enclosure schedule** names the room, the panel type and the panel layout sheet. Wall layouts say "See SEC-H series".
- **Board schedule** says which boards are powered by the network switch. Those are IP drops. They need a patch-panel port and a switch port. That is the link to Plot's Patching Schedule.
- **Rack contents follow the drop count.** At RCH the IT asked for 24-port panels sandwiched around 48-port switches. When the ACPs needed more drops, a 24-port panel and switch were added.
- **Current tables** feed the electrician's 120VAC circuits. Those are "by others".

**Where Schneider's own set breaks** (good reasons to generate from one source):

- SEC-G01 lists `ACP-4-02` as Panel Type D. Sheet SEC-H06 shows it as Panel Type C.
- SEC-G01 lists `ACP-7-01` as Panel Type F on SEC-H08. Sheet SEC-H13 is Panel Type N for `ACP-7-01`.
- SEC-G02 shows bubble 4 on `ACP-C-EL`. The key only has 1 to 3, and item 3 is the right part.
- SEC-G05 exists but is not on the drawing list.

## How Plot could build these fast

The idea: these sheets are views of Devices Plot already has. The ACP on the plan, the ACP on the riser, the ACP on the wall and the ACP row on the schedule are one Device. Plot adds a place for it to hang (a wall field or a rack) and a real size.

**1. A Room (closet) object.** Name ("IT Room C-10"), floor, kind (IDF, MDF, TR, EMR). Devices get a "homes to" room. The riser box, the wall layout title and the schedule "Location" column all read it.

**2. Wall field editor.** A new kind of Viewport content, drawn in real inches.

- Drop one or more 4' x 8' plywood sheets. Grid snap at 1" (2" gaps are the norm).
- Drag enclosure Devices from the left rail onto the plywood. Each Block carries H x W x D, so the box is the right size. The tag, bubble and HxWxD text are drawn for you.
- A trough tool (vertical or horizontal run), EMT nipples that auto-connect enclosure to trough, and "by others" stamps: 120VAC conduit and junction box, fire alarm tie-in, dry contact.
- Auto layout button: stack the room's enclosures in a column beside a trough with 2" gaps, then dimension the group.
- Auto key list (bubble numbers fixed per Block across the set, like Schneider's racks) and auto current table (sum of each Block's amps).
- Enclosures drawn dotted when they belong to another phase or "future".

**3. Rack editor.** Same Viewport idea, but the grid is rack units.

- Pick a rack model (U count, floor or wall, two-post or cabinet). U numbers print on both rails, 1 at the bottom.
- Drag equipment onto a U slot. Each item takes its U height. Items cannot overlap. Empty spans can be marked "Reserved".
- Faces: labeled bars by default (Schneider security style). Optional face image (AV style).
- Auto key list, U brackets on request, power table.
- **Auto-fill from the Patching Schedule.** Count the IP Devices homed to this room. Make ceil(n / 24) 24-port patch panels and ceil(n / 48) 48-port switches. Stack them in the RCH sandwich order: panel, switch, panel. Put fiber enclosure and cable manager on top, UPS at the bottom. Name them `PP-1`, `PP-2`, `SW-1`. Then the Patching Schedule's "switch" and "patch-panel port" columns can pick from real rack items instead of free text.

**4. Panel layout.** Start small: an enclosure Block can hold child Devices (boards, supplies, distribution modules) placed on its backplate and door, like a wall field inside a box. A Panel Type is a saved arrangement reused by many enclosures, with a "typical for" list. The board and power schedules then fall out as filtered Schedules of those child Devices.

**5. Enclosure schedule.** A filtered Schedule of enclosure Devices, with Panel Type and "Panel Layout Drawing" filled from the sheet that shows that type. No more stale pointers.

**6. Enlarged room plan.** A second Viewport on a Sheet that shows a crop of the same Underlay at 1/2" = 1'-0", with the rack and ACP footprints and a hatched clearance zone. This reuses the Viewport and Drawing Scale Plot already has.

### Open-source pieces

| Tool | Licence | What to take |
|---|---|---|
| NetBox `dcim/svg/racks.py` (`RackElevationSVG`) | Apache-2.0 (checked) | Port the model and the drawing rules to TypeScript: rack `u_height`, `starting_unit`, descending units, front and rear faces, each device a bar or its front image, unit labels in a side column. |
| NetBox `devicetype-library` | CC0-1.0 (checked) | Equipment data we can ship: maker, model, part number, `u_height`, `is_full_depth`, power ports, and front and rear elevation images. The exact RCH patch panel, Belden `RV6PPF1U24BK` (1U, 24 port), is in it with a front image. |
| draw.io / diagrams.net (`jgraph/drawio`) | Apache-2.0 (checked) | Its rack stencils (the `mxgraph.rack*` shape sets for generic racks, Cisco, Dell, HP, APC) as vector faces, and its rack container behavior: items snap to units inside a cabinet shape. |
| `nwdiag` package, `rackdiag` | Apache-2.0 (checked) | A tiny text format for a rack, lines like `1: UPS [2U]`. Good as a paste-in or export format for bulk edits. |
| Nautobot, Ralph | Apache-2.0 (not checked this session) | Same rack model as NetBox. Nothing extra needed. |
| RackTables, openDCIM | GPL (not checked this session) | Behavior only. Do not copy code. |

There is no open-source "plywood wall field" tool. It is a plain 2D layout with snap. Use Plot's own draw kernel and grid, and copy the rules from the Schneider sheets above.

## New data Plot would need

- **Room**: name, floor, kind, and which Sheet shows its enlarged plan.
- **Block physical size**: height, width, depth in inches. Rack units for rack gear. Mount kind: wall, rack, backplate, door.
- **Block electrical**: current draw in amps at 120 VAC (for the current and power tables). Output volts for supplies.
- **Block face**: a front-elevation Figure, separate from the plan symbol. Optional face image.
- **Device placement off the plan**: which wall field or rack it hangs on, and where (x, y in inches on the plywood, or the bottom U in a rack).
- **Parent Device**: a board or supply belongs to an enclosure. Needed for panel layouts and board schedules.
- **Board fields**: board address, powered by (network switch, or a supply output), power output number, wiring typical.
- **Rack**: model, U count, floor or wall, height above floor, door or open frame.
- **Wall field**: plywood sheets (count and size), troughs, "by others" items.
- **Panel Type**: a letter, a saved arrangement of child parts, and the enclosures it is typical for.
- **Supplied by**: EDC or "by others" on any Device, so switches, UPS and PDUs can be drawn and labeled "(by others)".
- **Patch link**: the Patching Schedule's switch and patch-panel values point at rack items, not free text.

## Open questions for Isaiah

1. ❓ Do EDC jobs need all three kinds (wall layouts, rack elevations, panel layouts), or only some?
   ➡️ Build wall layouts and rack elevations first. Panel layouts come later, because they are mostly the maker's standard drawing with our tags on it.

2. ❓ Should these sheets use Schneider's letters, G for wall layouts and racks and H for panel layouts?
   ➡️ Yes. Keep the same letters as the rest of Plot.

3. ❓ Schneider draws these on 11 x 17 paper. Plot prints everything on Arch D. Is that fine?
   ➡️ Keep Arch D. Put four to six wall layouts or racks on one sheet, side by side.

4. ❓ Do you want them drawn to scale, or "not to scale" with dimensions like Schneider?
   ➡️ Store real inches so boxes are the right size, and print the scale as "None" with dimensions, the way Schneider does.

5. ❓ Racks, switches, UPS and PDUs are often by others (the owner's IT or the telecom contractor). Should EDC still draw them?
   ➡️ Yes. Draw them and label them "(by others)", because the ACP drops need those patch panels and switch ports.

6. ❓ When Plot fills a rack from the Patching Schedule, should it use 24-port patch panels around 48-port switches, the way Rock Center did?
   ➡️ Yes as the default, and let you change port counts per job.

7. ❓ Can we seed the equipment list from the free NetBox library, and add your usual parts (LifeSafety, Altronix, AMAG, Lenel, Belden, Chatsworth) by hand?
   ➡️ Yes. It is free to ship, and it already has sizes and front pictures for common rack gear.

8. ❓ Do you want one wall layout per room, or "typical" layouts with a floor placeholder and a "typical for" list?
   ➡️ One per room, generated for you. Add typicals later if the set gets too long.

9. ❓ Should every wall layout carry the current (amps) table?
   ➡️ Yes. Plot adds it up from each part's amps, so it never goes stale.

10. ❓ For rack faces, do you want plain labeled bars, or pictures of the real equipment?
    ➡️ Plain labeled bars, like Schneider's security sheets. Pictures stay optional.

11. ❓ Should the ACP you drop on the floor plan be the same thing that shows up on the wall layout, riser and schedules?
    ➡️ Yes. One Device, seen in several places, the same way the plan and the schedule already share it.

12. ❓ Do you want enlarged telecom room plans (the 1/2" = 1'-0" closet plans with clearance zones)?
    ➡️ Yes, as a second, zoomed-in Viewport on the same architect plan. Plot already has the parts for that.
