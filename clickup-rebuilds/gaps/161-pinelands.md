# Job 161: Pinelands Regional HS and JHS: Verkada access control takeover of existing Trove doors (ClickUp 86ackd99q)

- Job: jobs/Pinelands Schools/ ("Pinelands Regional Access Control Takeover.plt"). Built Nov 15 on 582350c9. 31 Pages, job check passes.
- Originals (161-pinelands/orig): EDC's design PDF (Dec 5 2025, two 34x22 pages, vector markup on raster architect plans: AC-n door tags, reader, intercom and closet symbols, closet callouts, scope of work, totals) and the Oct HS calc V3 (23 doors). Not pulled: JHS calc V3, the two Dec labor calculators, the district's PRSD floor maps.
- Page 1 = JHS (2 closets, 2 AC62, 20 AD34, 2 TD33 used as readers, iPad). Page 2 = HS (4 closets, 1 AC62 + 5 AC42, 22 AD34, 3 TD33, iPad, 25 licences). AC-20 to AC-22 at the HS are in a "door count needs confirmation, not on the map" box: not placed. AC-23 to 25 are new internal doors with new cable to Closet 4.
- Built: doors at their AC tag (read as vector text, Old Tag = AC-n), closets at the callouts' red dots, controllers as the callouts say. Doors are existing hardware reused: Hardware "Existing, reused (owner)". TD33s on library A11. 5-year licences. Scale guessed from 30 ft classroom pitch, 1" = 40'-0".

1. GAP No "reader swap only" door for a takeover: every door keeps its lock, contact, REX and wiring and only gets a new AD34. Plot still buys 42 DS160 REX sensors, 47 door contacts, 47 junction boxes and 2 AL600 lock supplies (the Hardware "owner" text drops only the lock). The calc buys controllers, readers, TD33s, batteries, cards and licences only.
2. GAP Plot raises an AUX overload on ACP-1-06 (4 DS160 at 65 mA) for REX sensors that are existing and already powered; with gap 1 fixed this goes away.
3. GAP The calc buys ACC-INT-ANGLE-4 angle mounts for the TD33s and a box of 100 ACC-EV3-1 cards; Plot buys neither.
4. NOTE Nearest-closet homing puts 7 HS doors on Closet 1 where the callout says 11 or 12 were seen wired there (the real home runs follow the existing Trove wiring). Reader runs over 250 ft flagged on 4 doors; they reuse existing cable.
5. NOTE (design) The HS calc (Oct) has 23 doors, 1 AC62 + 3 AC42 + AC12, 2 TD33; the Dec design has 25 doors, 1 AC62 + 5 AC42, 3 TD33. Built to the design.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1, 2 FIXED 43fd0016: Hardware "Existing, reused", "reader swap only" or "takeover" buys only the reader and license (no REX, contact, box, cable or lock supply), and its old REX does not load the AUX. This job: no Overload, L 3 runs.
- 3 OPEN (TD33 angle mount, card box).

## FIXED (KAL-606 thread, Nov 16)

3. Partly fixed (KAL-606): each TD33 buys one ACC-INT-ANGLE-4. The card box (ACC-EV3-1) is still open.
