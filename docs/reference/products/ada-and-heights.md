# ADA rules and default mounting heights

Plot places each part of a Typical at a height and moves parts apart when they collide, "never outside ADA reach and protrusion limits" (typicals decisions, follow-up round). This file lists those limits and the default heights to start from.

Two kinds of rules below:

- **Code:** quoted from the 2010 ADA Standards for Accessible Design (U.S. Access Board PDF) or NFPA 72. Plot must never break these.
- **Default:** a common starting height from a manufacturer or an owner's design standard. A job may change it.

All heights are above finished floor (AFF).

## Code: 2010 ADA Standards

### 205.1 Operable parts (scoping)

Operable parts on accessible elements, routes, rooms and spaces must meet 309. The advisory names "security and intercom systems" as covered controls.
Exceptions that matter here: parts used only by service or maintenance staff (panels, power supplies, controllers) do not have to meet 309. Where two controls do the same job in one space, one of them is exempt (not light switches).

203.9: inside **employee work areas**, elements only need approach, enter and exit. A duress button under a staff desk falls here.

### 307 Protruding objects

- **307.2:** objects with leading edges **more than 27 in and not more than 80 in** AFF may protrude **4 in max** into the circulation path. (Handrails 4-1/2 in.)
- **307.3:** post-mounted objects between 27 in and 80 in may overhang 12 in max.
- **307.4:** vertical clearance **80 in min**. Exception: door closers and door stops may be at **78 in** min.
- **307.5:** protruding objects must not reduce the required clear width of the route.

Plot rule: in a corridor or other circulation path, a part deeper than 4 in must have its bottom at or above 80 in, or its leading edge at or below 27 in. Examples: Verkada BZ11 horn (11.3 in deep), Algo 8186 horn (10.5 in), PTZ pendants. Readers, intercoms and REX sensors (under 2 in deep) are fine at any height.

### 308 Reach ranges

| Case | High (max) | Low (min) |
|---|---|---|
| 308.2.1 Forward reach, unobstructed | 48 in | 15 in |
| 308.2.2 Forward reach over an obstruction up to 20 in deep | 48 in | — |
| 308.2.2 Forward reach over an obstruction 20–25 in deep | 44 in | — |
| 308.3.1 Side reach, unobstructed (obstruction up to 10 in deep allowed) | 48 in | 15 in |
| 308.3.2 Side reach over an obstruction (max 34 in high, 24 in deep), reach depth up to 10 in | 48 in | — |
| 308.3.2 Same, reach depth 10–24 in | 46 in | — |

**Children (Advisory 308.1, guidance only):** where parts are meant mainly for children. Ages 3–4: 36 in high, 20 in low. Ages 5–8: 40 in / 18 in. Ages 9–12: 44 in / 16 in. Matters for EDC's school jobs (classroom call switches, student-used panic buttons).

### 309 Operable parts

- 309.2: clear floor space per 305 (30 × 48 in) in front of or beside the part.
- 309.3: operable parts inside one of the 308 reach ranges.
- 309.4: one hand, no tight grasping, pinching or wrist twisting. **5 lbf max** to activate.

### 404.2.7 Door hardware

Handles, pulls, latches, locks and other operable parts on doors: **34 in min, 48 in max**. This covers lock hardware and exit devices, not the reader on the wall, but many owners use the same band for readers.

### 702 and 708

- 702: fire alarm systems follow NFPA 72. Audible alarms max 110 dBA.
- 708 Two-way communication systems (intercoms, emergency call stations): must give **both audible and visual signals** (708.2). Handset cords 29 in min (708.3). Buttons fall under 309, so 48 in max.

Source: [2010 ADA Standards (U.S. Access Board PDF)](https://www.access-board.gov/files/ada/ADA-Standards.pdf), sections 203.9, 205.1, 307, 308, 309, 404.2.7, 702, 708.

## Code: NFPA 72 strobes (visible notification)

Wall-mounted strobes: **lens between 80 in and 96 in AFF**. If the ceiling is too low, mount within 6 in of the ceiling and reduce the covered room size. Applies to fire alarm strobes and is the usual rule for mass notification strobes (Algo 8128). Source: NFPA 72 Chapter 18 as summarized by [EC&M, "Strobe code compliance 101"](https://www.ecmag.com/section/integrated-systems/strobe-code-compliance-101-visible-appliance-requirements). The NFPA text itself is paywalled and was not read.

## Defaults by device

| Device | Default | Reference point | Where it comes from |
|---|---|---|---|
| Card reader | **36 in to center**, latch side of the door. At doors with an automatic operator, 24 in min clear of the door swing | Finished floor | Colorado State University Division 28 standard (owner standard). Must stay 15–48 in (ADA 308); many specs use 40–48 in, which IPVM forum posts also report |
| Keypad or reader with keypad | Top button 48 in max; center about 42 in | Finished floor | ADA 308/309. The 42 in center is common practice, no source found |
| Verkada AF64 face reader | **60 in**; 44–48 in only with the up-angle mount | Finished floor | Verkada AF64 install page |
| Video intercom / door station | Call button **48 in max**. Camera centerline about **57–59 in** (1,450–1,500 mm) | Finished floor | ADA 308. Aiphone JK-DA / JF-DA / JO-DA technical specs (camera centerline). Verkada publishes no height; Brivo says use its wedge "at ADA height" |
| Emergency call station / area of refuge call box | Button 48 in max. Audible and visual signal required | Finished floor | ADA 308 and 708 |
| REX PIR (e.g. Bosch DS160) | Above the door head on the secure side, wall or ceiling | Top of door frame | Common practice. Bosch page says "wall or ceiling"; exact height not published |
| REX push button | 34–48 in | Finished floor | ADA 404.2.7 band (it is door-release hardware) |
| Door contact | Recessed in the frame head, lock side | Top of door frame | Common practice |
| Strike, maglock | Strike at the latch centerline. Maglock on the header, 78 in min clearance under it | Door frame | HES instructions; ADA 307.4 door stop exception |
| Panic / duress button | Under the desk edge, within reach of a seated user | Desk top | ADA 203.9 employee work area; no numeric source found |
| Camera, indoor fixed | 8–10 ft, or ceiling | Finished floor or ceiling | Consumer and forum guides only (eufy, IPCamTalk); treat as weak. Keep bottom above 80 in where it protrudes over 4 in |
| Camera, PTZ or pendant | Ceiling or wall arm, bottom at 80 in min | Ceiling | ADA 307.4 |
| Ceiling speaker (Bogen NQ-S1810CT, Valcom VIP-120A) | In the ceiling tile | Ceiling | Product form |
| Wall baffle speaker (Bogen NQ-S1810WT) | Not published by Bogen. Bottom above 80 in in corridors (5.2 in deep) | Finished floor | ADA 307.2 forces the 80 in bottom. Bogen: one per classroom, every 20 ft in halls |
| Horn speaker (Algo 8186, Verkada BZ11, Valcom VIP-130AL) | Bottom 80 in min in circulation paths | Finished floor | ADA 307.2 |
| Strobe (Algo 8128) | Lens 80–96 in | Finished floor | NFPA 72 |
| Wireless AP | Ceiling. No maximum; ~18 ft still fine by RF design; pendant for high ceilings | Ceiling | Aruba community thread; Meraki install guide gives no height |
| Vape / air quality sensor (HALO 3C, Verkada SV2x) | **Ceiling, about 8 ft**; Verkada vape: no higher than 8–9 ft. CO₂-only on a wall at 3–6 ft | Finished floor | HALO install guide (search quote); Verkada sensor guidelines |
| Clock | Not found in the sources read | — | Gap |
| Wall phone | Highest operable part 48 in max | Finished floor | ADA 308 |
| Controller / power supply | No ADA limit (service-only part, 205.1 exception 1). CSU caps a fire panel at 70 in to the top; Verkada AC42 needs 2 in clear on the left | Finished floor | ADA 205.1; CSU standard; Verkada AC42 guide |

## What Plot should do with this

1. Each Block carries a default height and a reference (finished floor, top of door frame, ceiling), taken from this table.
2. Each Block also carries **depth** (for 307) and its **operable part** band (for 308/309), from the manufacturer files.
3. When parts collide, Plot may move a part only inside its legal band: operable parts 15–48 in (or the children's band on a school job, if the job says so), protruding parts outside 27–80 in.
4. If no legal spot exists, flag it. Do not guess.

Sources: [2010 ADA Standards](https://www.access-board.gov/files/ada/ADA-Standards.pdf), [Colorado State University Division 28 standard](https://housing.colostate.edu/wp-content/uploads/sites/8/2017/10/Div-28-Electronic-Safety-and-Security-03-09-17.pdf), [Boise State Division 28](https://www.boisestate.edu/operations/wp-content/uploads/sites/319/2025/02/Division-28-Electronic-Safety-and-Security.pdf) (readers "at ADA heights"), [Aiphone JK-DA spec](https://www.aiphone.com/wp-content/uploads/JK-DA-Technical-Spec.pdf), [Aiphone JF-DA spec](https://www.aiphone.com/wp-content/uploads/JF-DA-Technical-Spec.pdf), [IPVM reader height discussion](https://ipvm.com/discussions/card-reader-door-intercom-mounting-heights), [EC&M strobe article](https://www.ecmag.com/section/integrated-systems/strobe-code-compliance-101-visible-appliance-requirements), [Aruba AP height thread](https://community.arubanetworks.com/discussion/maximum-height-of-ceiling-for-aruba-335-ap), [eufy camera height guide](https://www.eufy.com/au/story/security-camera/security-camera-mounting-height), plus the manufacturer files in this folder.
