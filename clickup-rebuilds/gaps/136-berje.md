# Job 136 Berje Carteret (86ah02r5m) - gaps

Built Nov 15 on lead build f961f056. Folder 136-berje, job "Berje Carteret".
Source: EDC's one-page design (picture plan, scope callouts per door, Rev A 3-2-2026) + Verkada calculator 3.8. Not used: the 2024 door-sketch PNG. 20 Pages, `job check` passes.
Built: 5 doors + 4 intercoms + 4 AC12s at their doors (owner network, rack none):
- AC-1: front gate, the existing long-range reader reused (owner furnished) on AC12-1. IC-1: TD53 on D2, replacing the gate intercom.
- AC-2: AL54 on C4, with a WH32 (M16) on AC12-2.
- AC-3: main entrance, TD53 door (A9) with its existing lock.
- AC-4: MDF retrofit door, A8 + HES 5000-501-630 on AC12-4.
- AC-5: break door, A8 with its existing lock, on AC12-5.
- IC-3 and IC-4: back delivery gate, TD63 (spec copy D3) and TD53 (D2).
Scale guessed at 100 ft = 145 px at 50 dpi: the plan is a picture with no dimensions.
Calc compare: AC12 4, AD34 2, AL54 1, WH32 1, TD53 3, TD63 1, HES 5000 1, door licenses 4 and intercom licenses 4 all match. Hoods, conduit mounts, relays, EV3 pack and the answer-station license were added with `bom add`.
Plot adds what the calc lacks: 3 door contacts, a DS160 REX at AC-3, and an AL600 + 2 batteries at AC12-4.

All gaps below still happen on f961f056.

1. **A WH32 hub on an at-door AC12 measures its L6 to the AC12's closet.** GW-1's L6 to AC12-2 reads 310 ft ("no route drawn", to MDF), while AC-5's cables to AC12-5 read "to the controller at the door, 30 ft". Fix: treat a gateway landed on an at-door AC12 like a door landed there.
2. FIXED (415d2cf4: a Lock Model typed on a door is bought, even when the Typical row is by others). **`--lockModel "HES 5000-501-630"` prints "(by others)" on the BOM.** The Typical's strike row is by others, so the door's own lock model inherits that, though the help says the BOM buys it. EDC buys this strike (calc line 5000-501-630).
3. CAUSE FOUND, NOT A BUG IN AC12 POWER: the extra AL600 on AC12-4 powers AC-3's strike (the TD53 main-entrance door, A2, whose L4/E1/E2 home "To Lock Power Supply"); AC-3 names no panel so its supply rides the nearest Verkada panel, AC12-4. AC12-5 correctly gets none. With the lock existing and already powered, `panel supply <job> AC12-4 LPS1 --model none` drops it. **Only one of two like AC12 doors gets a lock power supply.** AC-4 (HES 5000) and AC-5 both use A8 on their own AC12. AC12-4 gets an AL600ULACM + 2 BT126 and AC12-5 gets none. The calc buys no supply at all: an AC12 powers one 12 V strike itself.
4. FIXED (415d2cf4: an AC12 at its door takes an A1 home with no --cable, like a camera). **An at-door AC12 placed with `device add --block ACP` gets no CAT6 home until `device set --cable A1`.** The issue warns, but the Block could default to it once `panel set --model AC12` says it sits at a door.
5. **Accessories of Verkada intercoms are not counted.** The rain hood (ACC-INT-HOOD-1, one per outdoor TD53/TD63), the TD53 conduit surface mount, the IOX relay per intercom that drives a gate or lock, the EV3 card pack and the answer-station license were all `bom add`. Fix: optional parts on the D/A intercom Typicals (hood and conduit mount), and a per-job credential and answer-station line.
6. FIXED (9c6eff74: `spec from` carries the Typical's subtitle, so `typical new --wiring` keeps the name; the "Door Type D2 Layout and Wiring: name" heading is read too; a name typed as --title goes to the subtitle and the title stays "Layout and Wiring"). The job's own D2 still holds the name as its title: `typical edit D2 --title "Layout and Wiring" --subtitle "<name>"` once. **`typical new` from `spec from D2` prints a broken heading.** It reads "Door Type D3 <title>: Video Intercom, Slide Gate Operator" with no "Layout and Wiring", and the BOM row says "D2 Video Intercom, Slide Gate Operator" after renumbering. `typical edit --title` reports no change.
7. FIXED (415d2cf4: a model typed as words takes no maker unless the words lead with one; a bare part number like AD64 keeps the row maker). **An owner-furnished reader of another kind still prints its Typical's maker.** AC-1 with `--model "Existing long-range vehicle tag reader"` prints maker "Verkada" on the BOM row. Fix: a typed model should clear the maker, or take `--maker`.
8. **Devices off the plan page.** IC-3 and IC-4 stand at a back delivery gate shown only on an aerial photo beside the plan, so they sit at the plan's edge. Placing a second picture (the aerial) as an inset viewport on the same Sheet would show them where they are.
9. **Design note: the plan is EDC's own marked-up picture.** Their door marks and callouts show under Plot's symbols, and Plot has no way to blank a picture region except the clean-scan whitening.

## Re-check Nov 15 on lead d635e3f9
- 1 still: GW-1's L6 still runs to the MDF at 310 ft.
- 2 FIXED: HES 5000-501-630 is bought.
- 3: the AL600 on AC12-4 was powering AC-3's TD53 strike. Dropped with `panel supply AC12-4 LPS1 --model none` to match the calc, since AC-3's lock is existing. Issue now warns "AC12-4: No lock output: AC-3 (D-1-06) needs a lock output, and  has 0" (blank supply name). There is no way to say that an intercom door's existing lock keeps its existing power.
- 4 FIXED: an at-door AC12 has its CAT6.
- 6 PARTLY: a new spec copy keeps its name ("Door Type D3 Test copy: Verkada Vehicle Gate…"), but the heading still lacks "Layout and Wiring". The job's old D2 copy still prints "D2 Video Intercom, Slide Gate Operator".
- 7 FIXED: the typed reader model prints without the Verkada maker.

## Fixes on abf68504 (lead thread)
- 1 FIXED: a gateway landed on an AC12 placed on the same plan measures its cable to the AC12's spot ("Estimate: to the controller at the door"), even when the AC12's Location names a room ("IDF Room, AC12 for the WH32"). On this job GW-1's L6 now reads 35 ft to AC12-2.
- 3 FIXED: an intercom door whose lock rows are all marked existing keeps its old power: no lock supply output, no AL600 for it. Mark A2's strike row: `typical edit <job> A2 --patch '{"parts":[{"key":4,"existing":true}]}'`, then `panel supply <job> AC12-4 LPS1 --model plot` (or leave the hand pick). With no lock supply at all the warning now says "has no lock power supply" and names both ways out; no blank name.
- 6: the heading takes "Layout and Wiring" unless --title is typed: --title is the heading words; a short --title like "Test copy" is kept as typed. Put the name in --subtitle. For the job's old D2: `typical edit <job> D2 --title "Layout and Wiring" --subtitle "Verkada Vehicle Gate, Video Intercom with Keypad on a Pedestal, Slide Gate Operator"` (tested, prints right).

## Confirmed Nov 15 on lead abf68504 (rebuild thread)
- Confirmed: GW-1's L6 is now short to AC12-2. A2's strike row is marked existing, and there is no AL600 and no lock-output warning. D2's heading is fixed by typical edit --title/--subtitle. 19 Pages, check passes.
- 9 NOTE: `shape wipeout <job> <sheet> --box x,y,w,h` (default --color plan on a picture plan, the picture's own colour round it) blanks a region of EDC's marked-up picture under Plot's symbols.

## Fix on 4f9c49a8 (lead thread)
- 5 FIXED IN PART: the BOM buys one ACC-IOX-RELAY per Verkada TD/TK/TS intercom on a door Typical, and one ACC-INT-HOOD-1 per outdoor TD53/TD63 (an outdoor Typical, or a subtitle or location that says gate, entrance, entry, exterior, outdoor, outside, parking or vestibule door). A Typical that keys either part, or a `bom add` line with the same part, stops the count. Not done: the surface conduit mount, the EV3 card pack and the answer station license. Drop the IOX and hood bom adds on this job.

## Confirmed Nov 15 on lead 3da5e1b7 (rebuild thread)
- IOX relay x4 and hood x4 are now bought by Plot; the bom-add rows are removed. Counts still match the calc. 19 Pages, check passes.
