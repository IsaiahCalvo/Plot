# Job 143: Daybright Financial office access control (ClickUp 86afpp99r)

- Job: jobs/Daybright/ ("Daybright Financial Office Access Control.pdf"). Built Nov 15 on 3367c8b5 from the customer's marked-up PDF: page 1 a furniture plan of a fifth-floor office suite (NTS), page 2 a second office's plan with dimensions; red boxes and PDF comments mark three doors. Task text: commercial account with 29 locations, plans to follow. No EDC design or calc; no cameras marked, so none placed.
- Two own-site Sheets (Office A, Office B). Scales: page 2 from its 54' dimension; page 1 guessed from 6 ft cubicles. Closets: Office A "MDF" (marked "MDF PoE ports available. Drop ceilings"), Office B Closet 104; both existing, network by others.
- Built: Office A main entry and Office B reception entry: Verkada TD53 intercom door with maglock, REX motion and push button (library A17; the comments say the existing auto operator must open on exit). Office A door 505: Verkada AL54 wireless lock, reader only (C4) on a WH32 hub (M16) landed on an AC12. Office B: lock supply only (ACP with no model). 6 Devices, 14 Pages, job check passes.

1. GAP No Typical for an intercom or reader door with an automatic door operator: both comments ask that the existing operator open the door on exit (and on a grant). A17 has no operator relay or actuator wiring (Schneider-style "auto operator interface" with an IOX or panel relay to the operator's activation input).
2. GAP A TD53 intercom door is its own controller and takes lock power from a panel's LPS, so Office B needed an "ACP". Typed AC12 there, nothing lands on it, yet the Device Count still counted 2 AC12 while the Head End bought 1 (Office A's). An AC12 that nothing lands on should warn, or the count should agree. Setting `panel set --model ""` leaves a lock supply enclosure only, which is what was wanted.
3. GAP Library A17's REX push button prints Manufacturer TBD, Part TBD (library B8 has Alarm Controls TS-14 for the same part).
4. GAP Issue printed ": No gateway: D-1-03 has a wireless lock, and no WH32 ..." with an empty system name before the colon.
5. NOTE The task says 29 locations and that plans will follow; only two offices have plans, so the job covers those two.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

- 1 OPEN (lead engineer, next): an auto door operator Typical.
- 2 FIXED c4034192: a Verkada panel with a typed model and nothing landed on it warns "Nothing lands on this AC12 ... Clear its Model (panel set --model "") to keep a lock power supply only, or land doors on it."
- 3 FIXED c4034192: A17 and A18's pneumatic push button is the Alarm Controls TS-14 (as B5 to B8).
- 4 FIXED c4034192: a panel finding with no panel no longer prints a leading ": ".

## FIXED (KAL-606 hand-fix thread, Nov 16)

1. Fixed by library A35 (55253327, KAL-622): A17 plus the existing operator, opened on a grant from the lock supply's second output. On exit the motion sensor drops the magnet and the operator's own push plate opens the door (Verkada's REX unlock setting covers the whole door, so the motion sensor does not fire the operator). A reader door on a dry-relay panel now has the same: library A37 (job 168 gap 3). Test: test/rebuild-gaps-168-operator.test.ts.
