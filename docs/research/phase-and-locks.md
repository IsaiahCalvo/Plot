# Phases and lock choices in real EDC jobs

Research for KAL-633, Nov 16 2026. Sources: the ClickUp rebuild gap logs in
`clickup-rebuilds/gaps/` (job number first), the copied scope at
`clickup-rebuilds/07-somerset/originals/scope.md`, Hillsdale's scope and plan text
(`clickup-rebuilds/12-hillsdale/work/`), and Plot's own library and code. The
original PDFs are not in this repo, so counts come from what each rebuild wrote down.

## Part A: how EDC shows phased work

No EDC set puts a phase field or a "P2" mark on a device. EDC uses four other ways.

| Job | What EDC did |
| --- | --- |
| 07 Somerset County ES | **Scope of work by phase.** The SOW (section 4 and section 8) says "Phase 1: AC-1" and "Phase 2: all other doors and intercoms". The set itself is named "Phase 1" and draws the phase 1 doors only. The phase 2 spots (AC-2/3/4/6/7, a second AC42) were labelled "AC-3 (Phase 2)" as plain text boxes on the plan. |
| 12 Hillsdale | **Its own colour and legend line.** 20 later-phase wireless openings are drawn in purple, tagged EXTRA_L_1 to 20, with the legend line "EDC EXTRA - NOT ON GC LIST". The scope says "Twenty additional wireless openings are shown on the plans for a later phase ... outside this scope." Rebuilt with Plot's Future status. |
| 168 OCVTS Jackson | **Plan notes.** EDC's notes split the doors: doors 1 and 2 are phase 1 (proposed earlier, never put in) and 3 to 7 phase 2. Both phases get built in this job, so Future status (off the BOM) is the wrong tool here. |
| 04 Cape May | **A plan note for rough-in.** "Run cable/conduit for future pedestal": the cable goes in now, the device later. The rebuild put the pedestal reader on a reader-only Typical. |
| 32 Manchester Phase 3, 166 Marine Park Phase 2, 16 St Leos "Addon, Phase 2", 36 Rutgers Prep "phase1" design | **A separate job and set per phase.** Each phase is its own ClickUp task and its own drawing set. Manchester Phase 3 is a different job from job 10, same school. |
| 158 Byram Lakes | Unclear. A second icon colour with no legend meaning (existing, ceiling, or phase 2?). Built all as new. |

Close cousins (owner wants it later, or a price option), each handled with notes or one option only:
job 15 Fort Lee (owner's strobe and lockdown marks as plan notes, "bid alternate"), 40 Adelphi
(AD34 as an alternate, in a note), 42 Our World Charter (Option A with cabling, Option B without),
122 First NJ Realty (two design options, built one), 123 Dual Insurance (optional strike, no mark).

What Plot has today: device status Future, "Future (Phase 2): shown for reference, not in this
contract" (`src/document/device-status.ts`, PR #142). It prints screened with an F, keeps the tag,
and leaves cable, riser, closets, panels and BOM; the BOM lists it apart under "Future (Phase 2)".
That matches Hillsdale and Somerset. It does not match OCVTS Jackson, where both phases are bought.

Read of the evidence: in five jobs a phase is a whole job; in two jobs (Somerset, Hillsdale) a later
phase is drawn for reference and not bought, which Future already covers; in one job (OCVTS Jackson)
both phases are bought and EDC only notes which doors go first. One job in about 160 is too thin to
justify a new per-device field. A plan note (or a Sheet note naming the phase 1 doors) covers it.

## Part B: lock variants per door type

### Plot's library already splits door Typicals by lock kind

| Lock kind | Library Typicals | Cables pulled |
| --- | --- | --- |
| Electric strike | A5, A6, A8, A15, A31 (AD34); A9, A11, A23 to A29 (intercoms) | L1, L3, L4, L2 (reader, contact, lock pair, REX) |
| Electrified mortise or lever lock with REX | A1, A2, A3, A7 | L1, L3, L4, L2 |
| Exit device, latch retraction (QEL) or rim with RX | A28, A30, A32, A33 | L1, L3, L4, L2 (plus a power transfer) |
| Maglock | B5 to B8, A16 to A18 | L1, L2, E1, D1, L4, L3 (adds push button and fire alarm release) |
| Wireless lock | C1 to C4 | none at the door, or L6 to a hub |

So the cable pull already changes only where the lock kind changes, and the kinds already have their
own Typicals. Inside one kind (say, strikes), the cables are the same: one 18/2 lock pair (L4).

### What the jobs show inside one kind

Jobs whose rebuild names each door's lock (gap log line cited):

| Job | Doors | Lock models on one door Typical | Extra Typicals, one per model | Extra Typicals, one per kind |
| --- | --- | --- | --- | --- |
| 16 St Leos (gap 15) | 13 (9 AD34, 4 TD33) | strikes: HES 6400 x5, HES 9400 x3, Adams Rite 4500 x1; also ND96 lever x1, M420P maglock x1 | built as 8 types; about 4 would cover reader x lock kind | about 0 to 1 |
| 98 Haledon | 59 | on A1: HES 1006CLB x21, HES 9500 x5, HES 7000 x2, Sargent/Yale MLRK1 kit x3 | +3 | +1 (the MLRK1 kit is latch retraction) |
| 32 Manchester Phase 3 | 3 wired + wireless | strikes HES 9400, 9500, 1500 by lockModel; wireless C1 to C4 already apart | +2 | 0 |
| 31 Alpine Learning | 14 | A2: HES 1500 x1, HES 9600 x3 | +1 | 0 |
| 137 Guardian | 11 | A6: HES 1006CLB x7, HES 9600 x2 (gates) | +1 | 0 |
| 138 OLSS | 11 | HES 5000 x2, HES 9600 x1 on TD53 doors | +1 | 0 |
| 148 Somers Point | 33 wired | HES 9600 new, existing strike x16 | +1 (or a status) | 0 |
| 168 OCVTS Jackson | 7 | HES 9500 x4, HES 5000 x1, 2 unstated | +1 | 0 |
| 03 Varisco | 2 | HES 9600, HES 5000 | already built as A1 and A2 (+1) | 0 |

Jobs that mixed lock kinds already gave each kind its own Typical: 07 Somerset (M450 maglock and
HES 9500 strike), 38 St Johns (MG600DT maglock and HES 9500 strike), 123 Dual Insurance (M420
maglock pair and HES 1006 strike), 128 Bethlehem (latch retraction panic, HES 9400 strike, existing
maglock), 45 Livingston (new HES 9500 and existing lock).

### Why job 16 had 8 types for 13 doors

St Leos crosses two things: the reader (AD34 on a controller, or TD33 as its own controller) and the
lock (three strike models, one electrified lever, one maglock). It was built before `--lockModel`
existed, so every strike model also made a new Typical. The strike models (HES 6400, HES 9400,
Adams Rite 4500) pull the same cables, so about half of the 8 types differ only in one part number.

### Totals

Across the 9 jobs above: one Typical per lock model adds about 14 Typicals (1 to 3 per job, most
often 1). One Typical per lock kind adds about 1 to 2 in all, because EDC's and Plot's door types are
already split by kind. Plot already has the per-door model: `device set --lockModel` (PR #150, for
St Leos gap 15). The BOM buys it with the model's own words (`src/document/lock-models.ts`, Haledon
gap 2) and the lock drop check reads the lock (`src/document/systems/lock-drop-check.ts`). Still
open from Haledon gap 2: the drawn door keeps drawing the Typical's lock.

Recommendation from the evidence: one Typical per lock kind (the cable pull changes), and the strike
model per door with `--lockModel` (same cables). A motorized latch retraction kit (Haledon MLRK1)
counts as its own kind, since it draws more current and wants a latch retraction Typical.
