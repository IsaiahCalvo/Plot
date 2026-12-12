# Typicals and details in the Schneider sets

Research note for typicals: door details, camera details, intercom and miscellaneous device details, typical terminations, typical floors, and typical guest rooms. It also covers how a Device on a floor plan points at its typical. Source PDFs are the Schneider jobs in the private reference folder. Page numbers are PDF pages, starting at 1.

Short version:

- A typical is a numbered install detail for one kind of device setup, like "Door Type A1" or "Camera Type N1". The code is a family letter plus a number.
- Each Device tag on the plan is a split bubble. The top half is the Device name. The bottom left is the cable type code. The bottom right is the typical code.
- The same code also shows up in the schedules, as an "Installation Detail" or "Typical Wiring Detail" column, sometimes with the sheet, like `A1(SEC-L01)`.
- One tag can stand for a whole door. Columbia says so outright: the card reader bubble marks the door, and the door typical shows the contact, REX, lock, and hinge.
- A few typicals cover almost everything. On Rock Center's floor plans, 926 bubbles point at 38 of the 41 device typicals, and the top four (C1, C2, M4, N1) cover 70% of them.
- Every job uses the same sheet template, the same family letters, and the same legend. The contents of a code change per job, because the hardware changes. That makes typicals a library you copy and edit, not a fixed catalog.
- "Typical floor" and "typical room" are a different idea. They mean one plan that stands for many floors or rooms. Tags there use `YY` in place of the floor number.

## Inventory

All Schneider sheets are ANSI B (17 by 11), drawing scale "None". No detail carries its own "NTS" label; the title block says "None" for the whole sheet.

### Detail sheets (typicals proper)

| Job | Sheet | Title | What it is | PDF page |
|---|---|---|---|---|
| Rock Center (SE-011) | SEC-A02 | Legend Page | Device Labeling (split bubble) and Cable Types table | 2 |
| Rock Center (SE-011) | SEC-A03, SEC-I01 | ACS Terminations Legend | Naming rules for enclosures and boards | 3, 55 |
| Rock Center (SE-011) | SEC-J01–J04 | ACS Typical Terminations | Gateway, power supply, and power distribution boards, Details A1, B1–B5, C1–C4, E1–E2 | 72–75 |
| Rock Center (SE-011) | SEC-K02–K03 | Intercom System Details | Intercom Types K1, K2, K2A, K3, K4 | 78–79 |
| Rock Center (SE-011) | SEC-K04 | Intercom System Details | Area-of-refuge head-end wiring (not a typical) | 80 |
| Rock Center (SE-011) | SEC-L01–L08 | Door Details | Door Types A1–A4, B1–B4, C1–C3, D1–D3, E1–E2, G1–G4 (20) | 81–88 |
| Rock Center (SE-011) | SEC-M01 | Miscellaneous Device Details | Types M1 panic button, M2 duress, M3 local alarm, M4 wireless lock gateway | 89 |
| Rock Center (SE-011) | SEC-O01–O05 | Camera Details | Camera Types N1–N3, O1, P1–P5, Q1–Q2, R1 (12) | 95–99 |
| 550 Madison (Rev2 submittal) | SEC-A02 | Legend | Same split bubble legend, bigger cable table | 3 |
| 550 Madison | SEC-J01–J10 | Access Control Panel Typical, Lock Power Supply Typical | Panel and power supply terminations | 43–52 |
| 550 Madison | SEC-K02 | Intercom Typicals | Intercom Type A master station and stations | 54 |
| 550 Madison | SEC-L02–L09 | Door Typicals Sheet 1–8 | Door Types A1–A3, B1–B2, C1–C2, D1–D6, E1, F1, G1–G2, H1, I1 (23) | 56–63 |
| 550 Madison | SEC-M01 | Miscellaneous Typicals | M1 under-desk push button and others | 64 |
| 550 Madison | SEC-O01–O07 | Camera Typicals Sheet 1–7 | Camera Types N1–N7, O1–O4, P1–P2, Q1–Q3, R1, S1, E1–E2 (20) | 66–72 |
| 550 Madison | SEC-T02–T05 | Typical Turnstile Entry and Exit, Turnstile ACP | Turnstile wiring typicals | 74–77 |
| 550 Madison (Rev2 for review) | same series | same | Same typicals, one page earlier | 55–71 |
| Columbia Site O (Rev4) | SEC-A01 | Title Page | Notes that explain how tags point at typicals | 2 |
| Columbia Site O | SEC-A03 | Legend Page | Same split bubble legend | 4 |
| Columbia Site O | SEC-J01–J07 | Typical ACS Terminations | Details X1–X8, Y1–Y2, Z1 | 51–57 |
| Columbia Site O | SEC-K02 | Typical Intercom Wiring and Installation Details | Intercom Types A1–A4 | 59 |
| Columbia Site O | SEC-L01–L05 | Typical Door Wiring and Installation Details | Door Types A1–A9, A6B, D1–D2 (12) | 60–64 |
| Columbia Site O | SEC-M01 | Typical Miscellaneous Wiring and Installation Details | Types M1–M2 | 65 |
| Columbia Site O | SEC-O01–O02 | Typical Camera Wiring and Installation Details 1–2 | Camera Types N1–N3, O1–O2 | 67–68 |
| Galaxy Core and Shell (Rev3) | SEC-J01–J06 | Typical terminations | Panel and power supply terminations | 117–122 |
| Galaxy Core and Shell | SEC-K02 | Intercom details | Intercom Types K1–K3 | 124 |
| Galaxy Core and Shell | SEC-L01–L12 | Door details | Door Types A1–A4, B1–B5, C1–C3, D1–D2, G1–G10 (24) | 125–136 |
| Galaxy Core and Shell | SEC-M01–M03 | Miscellaneous details | Types M1–M9 | 137–139 |
| Galaxy Core and Shell | SEC-O01–O06 | Camera details | Camera Types N1–N14, N16–N17, O1 (17) | 146–151 |
| Galaxy Fitout 2 (Rev4) | SEC-K02-P2 | Intercom details | Intercom Types K1, K3 for that package | 31 |
| Galaxy Fitout 3A (Rev0) | SEC-A01–A03, SEC-J01–J05 | Security Device Typical Details (all packages) | A separate common typicals submittal, reattached "for reference only" | 25–35 |

### Typical floors and typical rooms

| Job | Sheet | Title | What it is | PDF page |
|---|---|---|---|---|
| Rock Center (SE-011) | SEC-B10–B17 | Floor Plan – Typical Floors 8-10, 11-14, 15, 16-18, 19-20, 21-22, 23-25, 26-28 | One plan per floor group, tags use `YY` | 14–21 |
| Columbia Site O | SEC-B04, B08, B09, B10, B14, B15, B18 | 3rd-4th, 7th-9th, 10th-15th, 16th-18th, 22nd-24th, 25th-28th, 31st-32nd Typical Floor Security Device Layout | Same idea | 8–37 (several pages each) |
| RCH Guest Room Data Outlets | SE-T-A02 | Drawing List and Legend Page | Split bubble where the typical half points at an architect detail | 3 |
| RCH Guest Room Data Outlets | SE-T-B06–B13 | Typ. Floors … Guest Rm. Data Outlets | Typical floors of guest rooms | 7–14 |
| RCH Guest Room Data Outlets | A-700–A-720 | Architect Reference Details (Typical Hotel Guestroom Details) | 21 architect sheets, one per room type, with a room-type table | 18–38 |

Not typicals, but close: riser labels like `A1 (Typ.)` and `Typ. of 4` (Rock Center risers, Galaxy fitouts) mean "this cable, repeated this many times". The risers note covers them.

## Anatomy of a typical detail

### The sheet

A detail sheet is the normal Schneider sheet: the frame, the title block on the right, one sheet title like "Door Details" or "Camera Typicals Sheet 1". Inside the frame the sheet is cut into equal columns by thin vertical rules. Each column is one typical. Doors run three to a sheet at Rock Center and 550 Madison, sometimes two. Cameras run two or three to a sheet. Terminations run one to four boards per sheet.

There is no detail bubble with a sheet reference under it, the way an architect does it. The only label is a bold title across the top of the column: "Door Type A1 Layout and Wiring", "Camera Type N1 Detail", "Intercom Type K2 Installation and Wiring Detail", "Miscellaneous Type M3 Layout and Wiring", "Typical Terminations (LPS1-YY-ZZ) Detail B1". 550 Madison and Columbia add a short subtitle after a colon: "Camera Type N1: Interior Fixed Dome Network Camera – Recessed Ceiling Mount". There is no per-detail scale; the whole sheet says "None".

![Rock Center door detail sheet SEC-L01, three typicals side by side](img/typicals/se011-l01-sheet.jpg)

### A door typical (Rock Center SEC-L01, Door Type A1)

Top to bottom, one column holds:

1. **Title.** "Door Type A1 Layout and Wiring".
2. **Two elevations.** The door seen from the entry (unsecured) side and from the exit (secured) side. Ceiling line, 3/4" conduit, junction box, and the mounting height of the reader (42"). Devices are circled numbers on the drawing.
3. **Keyed list.** The circled numbers explained: 1 Door Contact, 2 Card Reader, 3 Electrified Mortise Lock with REX Switch (by others), 4 Electrified Power Transfer Hinge (by others), 5 Junction Box (by others). "By others" marks hardware Schneider does not furnish.
4. **Door Operation.** Three short paragraphs: Ingress, Egress, Fire Alarm Condition. This is the sequence of operation for this door type.
5. **Wiring diagram.** A dashed box labeled Junction Box. Home runs come in from the top, each with a cable type code tick (L1, L2, L3, L4, G1, D1) and a cable label pattern (`CR-D-xx-yy`, `DC-D-xx-yy`, `LU-D-xx-yy`, `REX-D-xx-yy`) with its destination ("To Access Control Panel", "To Lock Power Supply"). Wires fan out by color (Red, Black, White, Green) to the device terminals at the bottom: the card reader's terminal strip, the door contact, the lock and REX switch, the power transfer hinge. A side note explains the label: "Cable Label: xx-Floor Number, yy-Device Number".

![Door Type A1 column: elevations, key, operation, wiring](img/typicals/se011-l01-door-type-a1.jpg)

550 Madison's door typicals are the same layout with small changes: EMT conduit, a resistor assembly on the REX and contact wires, and a numbered "Notes" block at the top right ("Video intercom substation is only typical for door D-01A-07A").

![550 Madison Door Typicals Sheet 1](img/typicals/550mad-l02-door-typicals-sheet1.jpg)

### A camera typical (Rock Center SEC-O01, Camera Type N1)

1. **Title.** "Camera Type N1 Detail".
2. **Mounting views.** One or two small section views, each with its own caption: "Recessed Ceiling Mounted – Interior", "Surface Ceiling Mounted – Interior". Ceiling slab, finished ceiling, telecom outlet, CAT6 cable "thru J-hooks or 3/4" conduit", patch cord.
3. **Keyed parts with part numbers.** "1 Axis, Fixed Camera, P3265-LV", "2 Axis, Recessed Mount Kit, TP3202".
4. **Note.** "Reference to SEC-N series drawings for mounting type." The camera schedule says which mounting view applies to each camera.
5. **Wiring diagram.** One home run: "To PoE Switch (By Others)", cable label `C-yy-zz`, cable type A1, into a telecom outlet in the junction box, then a CAT6 patch cord to the IP camera.

![Camera Type N1 detail](img/typicals/se011-o01-camera-type-n1.jpg)

550 Madison puts part numbers straight into the key ("Axis, M3045-V, Fixed Dome Network Camera", "Axis, T94B05L, Recessed Mounting Hardware") and gives each mount its own typical number (N1 recessed ceiling, N2 pendant wall, N3 surface wall back box).

![550 Madison Camera Typicals Sheet 1, top half](img/typicals/550mad-o01-camera-typicals-sheet1.jpg)

### Intercom and miscellaneous typicals

Same shape as the camera typical. Intercom Type K1 (Rock Center SEC-K02) shows a desk master station with front and side views, the mounting height (4'-11"), the part ("Aiphone, IX-MV7-HB"), and a one-line wiring diagram. K2 adds a door release relay to the access panel on cable D1. Miscellaneous types (SEC-M01) cover panic buttons, duress alarms, local alarm horn strobes, and the wireless lock gateway. Each has a small "Operation" paragraph like the door typicals.

### Typical terminations (Rock Center SEC-J01–J04)

These are not device typicals. They are panel-side wiring pictures: a Visionline gateway, a LifeSafety Power FPO250 board, a power distribution board. Each is titled with the board's name pattern and a detail code: "Typical Terminations (LPS1-YY-ZZ) Detail B1". They are drawn from the maker's board artwork, with jumpers, fuse, voltage setting ("Set to 24V"), battery leads, and the fire alarm input. The name pattern (`LPS1-YY-ZZ`) is how an enclosure points at its detail. Plans do not reference them; the panel layouts and board schedules do.

![Typical terminations sheet SEC-J01](img/typicals/se011-j01-typical-terminations.jpg)

### Typical floor (Rock Center SEC-B10)

A normal floor plan sheet. Two things mark it as typical:

- The title: "Floor Plan – Typical Floors 8-10".
- A numbered note: "The devices represented on this drawing are typical for Floors 8-10 unless otherwise specified. YY represents the 2-digit floor number."

Every tag on the sheet uses `YY` where the floor would go: `D-YY-01`, `C-YY-02`, `WG-YY-03`. Exceptions go in notes ("The Rack is only on 9th floor IT/FA room"). Columbia does the same with sheets titled "7th-9th Typical Floor Security Device Layout". The schedules still list real Devices per floor (`C-8-01`, `C-9-01`, `C-10-01` in the camera schedule).

![Typical floor sheet SEC-B10 with YY tags and the typical-floor note](img/typicals/se011-b10-typical-floor-yy.jpg)

### Typical room (RCH Guest Room Data Outlets)

This set is for guest room data outlets. Schneider does not draw its own room typical. It includes the architect's guest room sheets (A-700 to A-720, "Typical Hotel Guestroom Details") with the phone/data and TV data outlets boxed in red. Each architect sheet has a room plan, an RCP with power and data, elevations, and a room-type table (Type, Floors, Room No., Qty, Bathroom Type, Remarks), like "Q-1.0L-A, 13 thru 15, rooms 9 and 11, qty 43". Room types are named by bed and hand (King, Queen, Double, L or R, variant A or B).

![Architect typical queen guest room, with the room-type table](img/typicals/rch-guest-a700-typical-room.jpg)

## How plans reference typicals

### The split bubble

Every Schneider set explains it on the legend sheet under "Device Labeling". It is the same drawing in Rock Center, 550 Madison, Columbia, and Galaxy.

![Device Labeling legend from SEC-A02](img/typicals/se011-a02-device-labeling-bubble.jpg)

A circle cut by one horizontal line, and the lower half cut again by a short vertical line:

| Part | Name on the legend | What goes in it | Examples |
|---|---|---|---|
| Top half | Point Name | The Device tag, `XX-YY-ZZ`: device type, floor (optional), number per type | `D-6-01`, `C-6-02`, `WG-6-05`, `CR-6-EL`, `D-YY-SB` |
| Bottom left | Cable Type Reference (AA) | The cable type code from the Cable Types table on the same legend | `A1` (CAT6), `E2`, `D1`, `L` (the composite L1–L4 reader cable), `--` (no cable, wireless), `L,D1` (two cables), `(2)E1` (two of one), `TBD` |
| Bottom right | Device Typical Reference (BB) | The typical code | `C1`, `N1`, `M4`, `A1`, `K2A`, `TBD` |

The cable half and the typical half both use letter-plus-number codes, so `A1` can mean a cable (CAT6) on the left and a door typical on the right. Position is the only thing that tells them apart.

The cable table sits next to the bubble legend: Type, Description (like "23AWG – 4P"), Applications, Installation, Manufacturer, Part No.

![Cable Types table, Rock Center SEC-A02](img/typicals/se011-a02-cable-types.jpg)

### On the plan

The bubble sits near its device symbol. When there is room it floats beside the symbol with no leader. When the plan is busy, a thin straight leader runs from the bubble edge to the symbol (Galaxy uses leaders almost everywhere). Bubbles are all one size on a sheet, no matter how long the text. The text is centered in each part.

![Rock Center Floor 6 bubbles: doors, cameras, gateways, intercom](img/typicals/se011-b08-plan-bubbles.jpg)

![Galaxy Level 1 bubbles with leaders; tags there are panel-and-port based](img/typicals/galaxy-b03b-plan-bubbles.jpg)

There is no "See Typical T-3" callout text on any plan. The bubble is the whole reference. Plans carry general notes that say where the typicals live, like Columbia's title page: "See SEC-L01 through SEC-L05 for typical door wiring and installation details. The card reader symbol at each door in the SEC-B series floorplans serves to indicate card reader and overall card reader door location. The locations of all other devices at each card reader door such as door contacts, request to exit sensors, push buttons, and locks are shown in the SEC-L series drawings under the respective typical detail for each door."

So a door is one symbol and one bubble on the plan. The contact, REX, lock, and hinge live only in the typical and in the point schedule.

### In the schedules

The schedules repeat the same code, so the plan and the schedule agree:

- Rock Center camera schedule (SEC-N01): columns "Cables" (`A1`) and "Installation Detail" (`N1`).
- Rock Center access control point schedule (SEC-I02): "Typical Wiring Detail" with the sheet, `A1(SEC-L01)`, plus a "Device List" that spells out the parts of the door: `CR(T1),DC(T1),REX(T1),LU(T1)`.
- Rock Center wireless lock schedule (SEC-I11): "Typ. Detail (SE)" (`C2`) and "Detail Drawing Reference" (`SEC-L04`).
- Rock Center intercom schedule (SEC-K01): "Cable" (`A1`) and "Type" (`K2`).

### The guest room variant

RCH Guest Room Data Outlets uses a split bubble with a bigger right half. Top: `XX.YY.ZZ` (IT room, floor, outlet number, with dots). Bottom left: cable type `A1`. Bottom right, two lines: the architect sheet (`A-708`) over the architect detail and sub-detail (`A-3`). The legend calls the right half "Device Typical Reference" and says BBB is the architect page, C the detail, D the sub-detail. So the typical half can point at someone else's drawing.

![RCH guest room legend](img/typicals/rch-guest-a02-bubble-legend.jpg)

![Guest room bubbles pointing at architect details](img/typicals/rch-guest-b07-room-bubbles.jpg)

### How often each typical is used

Counted from the text of Rock Center's 25 floor plan sheets (SEC-B01 to B25, pages 5 to 29). 926 bubbles in all.

| Tag type | Cable | Typical | Count | What it is |
|---|---|---|---|---|
| D | `--` | C1 | 287 | Wireless lockset with card reader (the guest room doors) |
| D | `--` | C2 | 143 | Wireless lockset, another door setup |
| WG | A1 | M4 | 118 | Wireless lock gateway |
| C | A1 | N1 | 98 | Interior fixed mini-dome |
| D | L | A1 | 51 | Card reader door, electrified mortise lock |
| D | E2 | D3 | 42 | Key-unlocked door with electric lock |
| C | A1 | P5 | 28 | 180-degree camera, recessed wall mount |
| D | `--` | C3 | 25 | Wireless lockset, third setup |
| CR | C1 | E1 | 22 | Elevator dispatch card reader |
| IC | E1 | K4 | 21 | Area-of-refuge emergency call station |
| everything else | | | 91 | 28 more typicals, most used 1 to 14 times |

Two findings for Plot:

- The cable almost always follows from the typical. C1 is always `--`. N1 is always A1. M4 is always A1. A door typical sets `L`, or `L,D1` when an extra device is on the door.
- 550 Madison (423 bubbles) and Columbia (341 bubbles) look the same: a handful of typicals carry most of the plan. Columbia's top pair is `IC A1 A4` (145, apartment intercoms) and `C A1 N1` (98).

## What repeats across jobs

**The template repeats exactly.** Same sheet letters (J terminations, K intercom, L doors, M miscellaneous, N camera schedule, O camera details). Same bubble legend word for word. Same column layout, same "Door Operation" paragraphs, same wiring style. Rock Center (2024–25) and Galaxy (2022–23) door details are near copies.

**The family letters repeat.** Door typicals: A is a card reader door with an electrified lock, B is a pair or a heavier lock variant, C is monitoring only at Galaxy but wireless locksets at Rock Center, D is contact-only or gates, E is elevators, G is automatic operators and strikes. Camera typicals: N is interior fixed dome in all four jobs; O, P, Q, R are other models or mounts. Intercoms are K at Rock Center and Galaxy, A at 550 Madison and Columbia. Miscellaneous is M everywhere.

**The contents do not repeat.** Camera N1 is an Axis M3045-V at 550 Madison, a P3245-LV at Galaxy, a P3265-LV at Rock Center, and a P3245-V at Columbia. Door A1 has three cables at 550 Madison and four at Rock Center. Cable codes shift too: L1 is 22AWG-3P at 550 Madison and a 22AWG-1P plus 18AWG-2C composite at Rock Center. Each job's typicals are last job's typicals, copied and edited.

**Counts per job.**

| Job | Door | Camera | Intercom | Misc | Terminations |
|---|---|---|---|---|---|
| Rock Center | 20 | 12 | 5 | 4 | about 13 details |
| 550 Madison | 23 | 20 | several (Type A) | several | 10 sheets |
| Columbia | 12 | 5 | 4 | 2 | about 11 details |
| Galaxy Core and Shell | 24 | 17 | 3 | 9 | 6 sheets |

So a job has roughly 40 to 55 device typicals on 15 to 25 sheets.

**Galaxy made typicals a shared book.** On a job split into fitout packages, Schneider submitted one "Security Device Typical Details" set for all packages (submittal 281000-009, SE-010 Rev 1). Later packages reattach it "for reference only and are not being submitted for review again". That is the library idea in Schneider's own process.

## How Plot could build them fast

The goal: Isaiah never draws a typical twice, never types a typical code by hand, and never builds a typicals sheet by hand.

1. **A typicals library, like the Block library.** EDC keeps one library of Typicals across jobs. A job copies the ones it uses. Editing a job's copy does not change the library unless Isaiah pushes it back. That is exactly how Schneider works now (last job's A1, edited), and it matches Galaxy's shared typicals book.
2. **A Typical is a small drawing plus a form.** The drawing holds the views and the wiring diagram, drawn with Plot's normal tools and Blocks. The form holds the parts that change job to job: title, subtitle, keyed parts with maker and part number, "by others" flags, the operation text (ingress, egress, fire alarm), notes, and the default cable. Changing the camera model is a form edit, not a redraw.
3. **Start from pictures.** For the first jobs, a Typical's drawing can be an imported image or PDF crop of an existing EDC detail. Plot still numbers it, lists it, and links it. Redraw it as vectors later only if it is worth it.
4. **Auto-numbering by family.** Each Typical has a kind (Door, Camera, Intercom, Miscellaneous, Terminations) and a family letter. Plot gives the next free number in that family: A1, A2, A3. Renumbering is one command, and every Device and schedule follows, because Devices point at the Typical itself, not at its code.
5. **Blocks carry a default Typical.** Dropping the "Wireless lockset" Block gives C1 and cable `--` with no typing. Dropping a dome gives N1 and A1. Isaiah only changes the odd ones. On Rock Center most bubbles would fill themselves, because the Block already says what kind of door or camera it is.
6. **The cable follows the Typical.** A Typical names its default cable (or cables, or none). The Device takes it unless Isaiah overrides it. An override is shown so it is easy to spot.
7. **The split bubble is a tag style.** One setting on the Series or Sheet turns the plain name tag into the split bubble: name on top, cable left, typical right. Same size for every bubble on a sheet. A leader line appears when the bubble is dragged away from its Device.
8. **Detail sheets lay themselves out.** A detail Section (L for doors, O for cameras, and so on) fills itself with the Typicals that at least one Device in the set uses, in code order, two or three columns per sheet, new sheet when full. A Typical no Device uses drops off unless it is pinned. Sheet titles come from the kind ("Door Details", "Camera Details").
9. **Schedules show the reference.** The Patching Schedule and future point and camera schedules get Cable and Typical columns, and the typical can show its sheet, like `A1 (L01)`, computed from where Plot placed it.
10. **Typical floors are a Sheet setting.** A floor plan Sheet can say "typical for floors 8, 9, 10". Plot writes the standard note, shows `YY` in tags on that sheet, and lists the real Devices per floor on the schedules. This one needs grilling before any build (see the questions).
11. **Outside references.** A Typical can be a pointer to someone else's drawing (architect sheet A-708, detail A, sub-detail 3) with no drawing of its own. That covers the guest room set.

## New data needed

Nothing here is drawn in version 1. The Device already reserves Cable and Typical.

| Object | New fields |
|---|---|
| **Typical** (new, per Project, copied from the library) | id; kind; family letter; number (code = letter + number); title; subtitle; drawing (vector content or an imported image); keyed parts (key number, description, maker, model or part number, by others yes or no); operation text (ingress, egress, fire alarm); notes; default cable list; for door kits, the sub-devices on the door (reader, contact, REX, lock) each with its own cable; outside reference (sheet, detail, sub-detail) instead of a drawing; pinned yes or no; library source and version |
| **Typicals library** (new, per EDC, next to the Block library) | the master Typicals; last-used date |
| **Cable Type** (new, per Project, seeded from an EDC list) | code (A1, L1, E2); description (like 23AWG – 4P); application; installation; maker; part number. This also feeds the legend's Cable Types table |
| **Device** | Typical: points at a Typical, or TBD. Cable: a list of Cable Type plus count (so `L,D1` and `(2)E1` work), or "none" (`--`), or TBD. Each field remembers if it was overridden |
| **Block** | default Typical |
| **Series or Sheet** | tag style: name only, or split bubble |
| **Sheet** | kind "detail sheet" (holds Typicals in columns, laid out by Plot); for plans, the list of floors it is typical for |
| **Section** | which Typical kinds it holds (L doors, O cameras, K intercom, M misc, J terminations) |

## Open questions for Isaiah

1. Should typicals live in one EDC library that each job copies from, or be built fresh in each job? Recommended: one library that each job copies, so a job's edits stay in that job until you choose to save them back.
2. Should Plot keep Schneider's family letters (A doors with readers, C wireless locks, N interior domes, and so on), or number all typicals one way, like T-1, T-2? Recommended: keep family letters, per kind, because installers already read them and the bubble has room for two or three characters.
3. For the first version, can a typical be an imported picture of an existing EDC or Schneider detail, with Plot handling only the number, title, parts list, and placement? Recommended: yes. It gets typicals on sheets in days, and redrawing can wait for the ones that change often.
4. Should the cable fill itself in from the typical, with an override? Recommended: yes. On Rock Center the typical decides the cable almost every time.
5. Should a door be one Device with a door typical that lists the reader, contact, REX, and lock, the way Columbia does it, or should each of those be its own Device on the plan? Recommended: one Device per door on the plan, with the typical listing the parts. It keeps plans clean and matches every Schneider set.
6. Should the detail sheets show only typicals used in the set? Recommended: yes, used ones only, plus any you pin.
7. Should the split bubble replace the plain name tag everywhere, or be a per-sheet choice? Recommended: a per-job setting that defaults to the split bubble once any Device has a typical or cable.
8. How should typical floors work: one sheet whose Devices stand for every floor in the group, or one sheet per floor that only looks the same? Recommended: one sheet that stands for the group, with `YY` in tags and one schedule row per real floor. This needs its own grilling round, since it changes how Devices count.
9. Do EDC jobs need typical rooms, like hotel guest rooms, where the typical points at an architect's detail? Recommended: support the outside reference (sheet and detail) on a typical, and skip drawing our own room typicals until a job asks.
10. Should typical terminations (panel and power supply wiring) be in scope, or only device typicals? Recommended: only device typicals first. Terminations belong with wall layouts and panels.
