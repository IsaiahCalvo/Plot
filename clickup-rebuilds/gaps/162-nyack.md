# Job 162: Nyack School District: Isonas to Verkada at 6 sites, AC12 at every door (ClickUp 86acdkd0p)

- Job: jobs/Nyack Schools/ ("Nyack Schools Access Control.plt"). Built Nov 15 on 582350c9. 36 Pages, job check passes.
- Originals (162-nyack/orig/design.pdf): EDC's 6-page design (Nov 5 2025, same template as job 161: vector AC-n tags and notes on raster plans, per-site totals). Not pulled: six V1.3 labor calculators (HS, MS, UNES, Liberty, VCES, Admin) and the district's blank prints.
- Task: Isonas IP/PoE readers control each lock at the door, so Verkada needs an AC12 at each door; the Ethernet at each reader is pulled back to the AC12; a home-grown lockdown system must tie in by contact closure.
- Built: one Sheet per site (HS 16 doors, MS 5, Upper Nyack 5, Liberty 6, Valley Cottage 5, Admin 10 = 47). AC-1 (AC-2 at Upper Nyack) is a TD63 keypad intercom door (library A20). AD64 keypad doors on a new A21 copy of A6 with the reader swapped to verkada-ad64 (renumbered A3). Every other door an AD34 (A6). 41 AC12 placed at their doors and paired one to one (`panel assign --pairs`). Existing Isonas Ethernet reused: cable A1 marked existing. Doors Hardware "Existing, reused (owner)" except the two new retrofit doors (HES 9500 surface strike by locksmith). 5-year licences. One IDF per site at the main office (field verify). Plans NTS.
- Label fixes while reading: the HS page has a stray second "AC-5" label (16 doors in the totals, dropped); the Admin page's second "AC-9" is the tenth door (AC-10).

1. GAP Same as job 161: no reader-swap-only door. Plot buys 47 DS160, 47 door contacts and 47 junction boxes for doors whose contacts, REX and locks stay.
2. GAP No third-party lockdown input on access control: the task's home-grown lockdown system ties in by contact closure. Plot's lockdown parts are LENS products; nothing lands an outside lockdown contact on a Verkada controller input, and no Typical shows one (the fire alarm release is the nearest).
3. GAP The design buys "AD64 + Backplate" at the keypad doors; Plot's AD64 swap buys the reader only.
4. GAP No AD64 door Typical in the library: made by copying A6 through `spec from` / `typical new --wiring` and `typical swap-part 2 --part verkada-ad64`. A library A6 variant with the AD64 would save that.
5. NOTE Plot adds an AL600 lock supply at each site (6) for the TD63 strike; with AC12s at the doors and the existing lock power reused, the design buys none.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

1. Fixed by the job 161 change (43fd0016): every door whose Hardware says "Existing, reused (owner)" is a takeover door. Re-run on a copy of this job: the BOM now buys 2 DS160, 2 4460A, 2 strikes and 2 junction boxes (the two new retrofit doors only), 2 L runs, 41 AC12 and the licences.
2. OPEN: an outside lockdown contact landed on a Verkada controller input needs its own Typical and Verkada's input wiring from the guide; not built yet.
3. Covered by 8afaaded: the AD64 ships on its own mount plate (Verkada datasheet: 81 x 131.5 x 22.5 mm "with mount plate"), so it is one line. Library A31's reader row reads "Card Reader with Keypad, on its Mounting Backplate, Verkada AD64".
4. Fixed in 8afaaded: library Typical A31 = A6 with the Verkada AD64 (spec check passes, render checked). `device add --typical A31` brings it in.
5. Gone on the current branch: no AL600 or any lock supply in the BOM or wall gear of this job (the reused door hardware keeps its own power).

## FIXED (KAL-606 hand-fix thread, Nov 16)

2. Fixed: library E3, the lockdown system's dry relay (by others) on the Verkada controller's AUX IN and its GND on E2 (18/2), set up in Command as an AUX input with Input Type Scenario Trigger and the site's lockdown scenario (Verkada help, "Emergency lockdown", read Nov 16). Like E2 it lands on an AUX input and takes no door port and no door license. Assumed, as Verkada's page does not say: the relay is normally open and closes on a lockdown, and the input is not supervised. `device add <job> --block DC --typical library:E3`. Test: test/rebuild-gaps-162-lockdown.test.ts.
