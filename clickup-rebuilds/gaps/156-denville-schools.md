# Job 156: Denville Township schools: card readers on four existing exterior pair doors (ClickUp 86agjkxmf)

- Job: jobs/Denville Schools/ ("Denville Schools Access Control.plt"). Built Nov 15 on 582350c9. 13 Pages, job check passes.
- Originals: 156-denville-schools/orig/doors.pdf (district IT email + 8 photos: "the first 6 are the VV doors and the last 3 is the RV door"). Task: add readers ("swipes") to a few doors, no site walk; status design complete, calculators sent to the AE (not in ClickUp).
- Built: plan-less, two buildings (Valleyview MS, Riverview ES), each an MDF marked field verify, network by others. Photos show pair doors with vertical-rod exit devices and closers, so every door is library A28 (AD34, QEL exit device, EPT-10, door contact), now A1 after renumber. Read as 3 Valleyview doors (two photos each) and 1 Riverview door. Valleyview on an AC42, Riverview on an AC12. Door runs typed 150 ft. One photo saved on each door with a note.

1. GAP No pair version of A28: all four doors are pairs with rod exit devices. A28 buys one QEL, one EPT-10 and one door contact; a pair needs a QEL (and EPT) on each leaf, or on the active leaf only, plus a contact on each leaf in series (as A15 does for A6). Built as single-leaf A28.
2. GAP Tags run on across buildings: the Riverview door is CR-1-04 after Valleyview's CR-1-01 to 03 (same as job 150).
3. GAP The customer's photos are sideways (phone pictures stored without their turn, squeezed onto the email page). `device photo` has no --rotate, so each door's photo prints on its side.
4. NOTE (design) The QEL is by others on A28, but these doors already have plain exit devices; the job needs QEL retrofit kits or new devices from the hardware vendor. Plot can't tell "existing device to be electrified" from "new device by others".
5. NOTE (design) The email gives door counts by photo, not door names or locations; doors named by photo number.

## FIXED (KAL-606 hand-fix thread, Nov 16)

2. Fixed: each building numbers its own tags from 01 (KAL-632, 8bebe6e4), so the Riverview door is CR-1-01. An own-site Sheet with no building typed counts as its own school too. Test: test/rebuild-gaps-163-tags.test.ts.
3. Fixed: `device photo --rotate 90|180|270` turns a photo stored on its side (with --file, or alone on the photo already there; 0 undoes it). The photo page fits it turned and prints it turned in the PDF and on screen. Test: test/rebuild-gaps-156-photo.test.ts.
1. Fixed: library A36, A28 on a pair of doors. A QEL exit device and its own EPT-10 on each leaf, both QELs on the one door relay and both RX switches on REX1, a door contact over each leaf in series on DPI. The contact, QEL and EPT-10 rows are one per leaf (KAL-625), so each pair buys two of each. The notes say two QELs pull 2 A at once, so both run on the PS914 with a 900-2RS. `device set <job> <door> --typical library:A36`. Test: test/rebuild-gaps-156-qelpair.test.ts.
