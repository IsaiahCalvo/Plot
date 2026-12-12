# Decision ledger, part 1: typicals, wiring and cable codes

Audit of 2026-10-02. Status words: **Built** (built and matches), **Differs** (built but differs), **Building** (being built now, branch named), **Not built**, **Replaced**. "Chat" means Isaiah's own words in the session transcript; # is the message number in date order. Summary and ranking: `DECISIONS-AUDIT.md`.

## Typicals: first round (typicals-decisions.md 1–11, 2026-09-30; chat #17–#19)

| # | Decision | Source | Replaced by | Status | Evidence |
|---|---|---|---|---|---|
| T1 | One EDC library; each job copies the Typicals it uses; edits stay in the job until saved back | decisions 1 | – | Built | `plot typical new --from-library`, `plot typical save-to-library`; `src/document/typicals-library.ts` |
| T2 | Schneider family letters per kind; Plot gives the next free number | decisions 2 | – | Built | `plot typical code`, CLI `typical new --family`; library codes A1–A9, B5, N1–N13, V1–V10 |
| T3 | No picture typicals; generated elevations and wiring | decisions 3, chat #18 | Interim crops allowed (T12) | Built | `src/document/typical-gen/`; test bans `<image>`; 141 built-in SVGs rendered, none has a raster |
| T4 | Cable fills in from the Typical, override easy to spot | decisions 4 | – | Built | `syncAllDeviceLinks` (`typical-actions.ts:154`); "Cable differs" finding in `links` checker |
| T5 | Each Block carries a default Typical (and cable), so a dropped dome gives N1 and A1 with no typing | decisions 5, chat #19 | – | **Differs** | Field exists (`block.defaultTypicalId`) but every Block in a new job is blank, even after copying N1 from the library. CLI walk: `device add --block C` gives typical null, cable null |
| T6 | A door is one Device; its Typical lists reader, contact, REX, lock | decisions 6 | – | Built | Door Schedule hardware columns; door presets |
| T7 | Detail sheets show only Typicals used, plus pinned ones; Plot adds sheets | decisions 7 | – | Built | `detail-sheets.ts`; `typical edit --pin` |
| T8 | Split bubble replaces the plain tag once any Device has a Typical or Cable | decisions 8, chat #18 | – | Built | `tag-bubble.ts`, `bubble-grid.ts` |
| T9 | Typical floors (one plan for a group of floors, YY tags) need their own grilling round first | decisions 9, chat #18 | – | **Not built** | No code; the grilling round was never held. Nobody owns it |
| T10 | A Typical may point at another firm's sheet and detail | decisions 10 | – | Built | `typicals-parse.ts:33` drawing kind `reference` |
| T11 | Device typicals first; terminations and panel wiring go with wall fields and panels | decisions 11 | – | Built | Panel layouts' Typical Terminations (H sheets) |

## Typicals: follow-up and scope rounds (2026-09-30, 2026-10-01; chat #19, #25)

| # | Decision | Source | Replaced by | Status | Evidence |
|---|---|---|---|---|---|
| T12 | Interim picture typicals from Schneider crops, while generation catches up | follow-up, chat #19 | – | Built | `src/sheet/typical-picture.ts` crop dialog |
| T13 | Bubble halves: `TBD` not decided, `--` none, blank not used; Issue warns on every TBD | follow-up, chat #18 | – | Built | `typical-fields.ts:18`, `typical-issue.ts:36` |
| T14 | Each Block has a default mounting height and reference in the library; a job can override one and every typical redraws | follow-up, chat #19 | – | **Not built** | Generator honors `spec.overrides` (`heights.ts:100`), but no job-level height setting, no UI, no CLI. Nobody owns it |
| T15 | No collisions, ADA kept: Plot moves the other part, says what it moved, flags when no legal spot | follow-up, chat #19 | – | **Differs** | Engine only (`resolveHeights` moves and conflicts); nothing in the app shows the moves, since T14 has no way in |
| T16 | Terminals typed once per product; library covers Schneider's parts and EDC's lines (Verkada, i-PRO, Brivo, Bogen) | follow-up | – | Built | `circuit/catalog.ts`, `typicals-library-parts.ts`, `plot part show` |
| T17 | Generated wiring looks like Schneider's: square routing, nothing crosses a door or device, series and parallel right, resistors placed | follow-up, chat #19 | – | Built | `collisions.ts`; `test/typical-gen-collisions.test.ts`; end-of-line checks `check-supervision.ts` |
| T18 | Cable label rule lives on the Typical (`CR-D-xx-yy`); schedules fill the real label | follow-up | – | Built | `cableTag` in `links/`; Cable Schedule rows |
| T19 | Prove one door (A1) and one camera (N1) end to end first | follow-up | – | Built | `docs/ui/build-v3/typical-gen/COMPARE.md`, review set |
| T20 | Generated typicals print on detail sheets, screen and PDF | scope round | – | Built | `print-typical-gen.ts`, `print-details.ts` |
| T21 | No typical form yet: bubble shows TBD; detail column says "Typical to be issued" | scope round, chat #25 | – | Built | `detail-layout.ts:24` |
| T22 | Device boxes grow and shrink with terminal count; nothing collides | scope round, chat #25 | – | Built | wiring layout reflow; collision test |
| T23 | Combined and separate hardware first-class (maglock, REX motion, push button, strike, crash bar, glass break, turnstile) | scope round, chat #25 | – | Built | `hardware-locks.ts`, `hardware-devices.ts`, `turnstile.ts` |
| T24 | Door contexts: single, double, glass slider, cage, overhead | scope round, chat #25 | – | Built | `openings.ts` (DOOR_CAGE, DOOR_OVERHEAD, DOOR_SLIDER), `door-pair.ts` |
| T25 | Camera typicals across mounts and forms (recessed, surface, pendant, wall, pole, corner, elevator; dome to dual-lens) | scope round, chat #25 | – | Built | `camera-catalog.ts` forms and MOUNTS; 74 camera presets |
| T26 | AV typicals (Bogen speakers, horns, sirens, strobes, 25/70 V) | scope round, chat #25 | – | Built | V1–V10, `av-*.ts` |
| T27 | AV family letter V; AV cable codes in no Schneider legend | audit rulings | Replaced the earlier S1–S10 | Built | `AV_V1.svg` reads "Type V1"; U1–U4 |
| T28 | Not a phone feature: typicals are built at a desk; no more phone work here | scope round, chat #25 | – | Built for typicals; see conflict C1 | – |
| T29 | American spelling everywhere in the UI | scope round, chat #25 | – | Built | No UI string or printed SVG says colour, centre, grey (grep of `src` and 141 SVGs; v4b branches clean) |

## Fidelity rule and audit rulings (2026-10-01, 2026-10-02; chat #22, #26)

| # | Decision | Source | Replaced by | Status | Evidence |
|---|---|---|---|---|---|
| F1 | A Plot typical is one-to-one with Schneider's; only device, crisp vectors and approved text formatting differ | fidelity rule, chat #26 | – | Built | Region-by-region audit loop, `typical-gen/audit/PROTOCOL.md`; Galaxy cameras keep "CAT6A Cables (By Others)" as drawn |
| F2 | Every wire goes through the junction box | fidelity rule, chat #26 | – | Built | A1, B4, D5, G1 wiring; Galaxy D2 has none because Galaxy draws none |
| F3 | DPDT push button: one pole breaks lock power, the other sends REX (every door with a button) | fidelity rule, rulings, chat #26 | – | Built | `door-separate.ts:128-138` (B4); circuit "Not wired" check |
| F4 | Independent auditor per typical until no unapproved difference | fidelity rule | – | Built | `typical-gen/audit/*` rounds |
| F5 | Terminals are plain open circles; filled dots only at splices | rulings | – | Built | Terminal-editor round; Schneider's slashed reader terminals dropped |
| F6 | A1 reproduces SE-011 exactly: 10-terminal reader, +24 VDC, lock and hinge 42", 3'-6" x 8'-0" door, 3" frame | rulings | Replaced COMPARE.md's "38 in" and "2 in frame" | Built | `door-a1.ts:23,121,170,190` |
| F7 | EDC choices (OSDP reader, 3'-0" x 7'-0") live in A1-OSDP and other library typicals | rulings | – | Built | `DOOR_A1_OSDP`; library A3 |
| F8 | No Schneider revision clouds or deltas in library typicals | rulings | – | Built | `door-galaxy-d2.ts:30` comment and output |
| F9 | Galaxy B3 and D2 reader is right: HID wired OSDP on four conductors, cable L1 | rulings, chat #50 | Replaced the "8-pin Wiegand" flag | Built | B3, D2 L1 = 4 conductors |
| F10 | G1 strike gets a home run on L4, "To Lock Power Supply" | rulings | – | Built | `Door G1 L4` home in probe output |
| F11 | Pneumatic push button name on two lines: "Pneumatic Push Button" / "(Form Z Contact)" | rulings, chat #47 | – | Built | `hardware-devices.ts:83`; B4 and D5 SVGs |
| F12 | Entry and exit captions on one line each | chat #22 | – | Built | "Entry (Unsecured Side)" in A1, B3, D2, D5 |
