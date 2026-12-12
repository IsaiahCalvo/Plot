# Job 140: Frankford Township School (Middle and Elementary), cameras, access control and LENS (ClickUp 86agdcu3v)

- Job: jobs/Frankford/ ("Frankford Township School Security Upgrades.pdf"). Built Nov 15 on 3367c8b5. ClickUp holds only the district's one-page vector school map (NTS) and an email asking to expand the quote for a COPS grant: camera upgrade, exterior and interior door access, classroom phones. No EDC design, survey or calc, so the design is from scratch (budgetary, grant scope). Classroom phones left out (not a Plot system).
- Scale guessed at 1.6 pt/ft (classroom about 30 ft), snapped to 1" = 50' (11x17). Closets guessed: MDF at "mc" by the MS office, IDF 1 at "TR", IDF 2 at "EG" in the elementary wing; fiber N1 backbones. Each Device homed to its nearest closet (pts.py).
- Built: Verkada. 22 CD53 corridor/lobby domes, 4 CF83-E fisheyes (gyms, media center), 11 CD53-E soffit domes at exterior doors, 7 CH53-E corner multisensors. Doors: 2 main entrances TD53 intercom doors (library A9), 9 exterior QEL exit-device doors (A28), 5 interior mortise doors (A7: both offices, nurse, media center, kitchen); 5 AC42. LENS IP: 5 lockdown buttons, 2 four-button boxes (MSO, ESO), 6 interior and 2 exterior strobes (Plot adds a LENSEXP-2). 77 Devices, 28 Pages, job check passes.
- No calc to compare.

1. GAP Lock drop check flags a QEL door's L2 (the REX pair: White REX1, Green GND) as a run "to a 1000 mA exit device", next to L4 (the real lock pair): every long QEL door warns twice. lock-drop-check.ts takes any conductor that lands on the lock part; the RX switch lands on the exit device too. It should count only the conductors that power the lock.
2. GAP The same check ignores the door's Exit supply: blank means "Own supply at the door" (PS914 drawn by default), and an explicit `--exitSupply "Von Duprin PS914"` still warns. With a supply at the door there is no long lock run to drop.
3. GAP Plot adds EXP-1-01 (LENSEXP-2) for the strobes and lists it on the wall layout and LENS Device Schedule, but the BOM has no LENSEXP-2 row.
4. GAP Customer sheet says "Plot": LENS Device Schedule description reads "LENS Expansion (Plot adds it; see the wall layout)".
5. GAP Interior strobes ST-I-1-03..06 land on the expansion (wall layout terminations), but their Typical (library X5) is titled "Interior Strobe on a LENS IP Head-End Relay". Two of six are on the head end; the others need the expansion strobe Typical (X14).
6. NOTE Verkada door Typicals buy "Door Contact, TBD, TBD" (16): maker and part print TBD on the BOM.
7. NOTE Placing an exterior camera on its door's reader spot gives a "sit on one spot" warning for each; moved the cameras 0.3 in. Expected.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

- 1 FIXED 67d5d151: the lock drop check counts only conductors that power the lock (terminal role power, else the run's home role); the QEL's RX pair on L2 no longer warns.
- 2 FIXED 67d5d151: a QEL door with Exit Device Supply blank or naming a PS914 has its supply at the door, so no warning; Off still checks L4. Lock Power "at door" also skips (answers job 147 gap 1).
- 3 FIXED 67d5d151: the BOM buys each LENSEXP-2 the power math adds (Where counts the strobes it serves). A typed LENSEXP line stands.
- 4 FIXED 67d5d151: the row reads "LENS Expansion, added for the strobe load (see the wall layout)".
- 5 FIXED 67d5d151: Issue warns "Set ST-I-1-03 ... to Type X14 (device set <tag> --typical library:X14)" for strobes on the expansion with a head-end Typical, and the reverse (X5/X14, X13/X6). It warns rather than swapping Typicals by itself.
- 6 FIXED 67d5d151: Verkada door Typicals buy GRI 4460A (the part EDC's Union Catholic calc names). Old job copies that printed TBD still count as unedited library copies.
