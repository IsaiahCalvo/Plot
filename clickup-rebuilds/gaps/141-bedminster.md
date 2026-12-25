# Job 141: Bedminster Township School, camera additions (ClickUp 86ag4f671)

- Job: jobs/Bedminster/ ("Bedminster Township School Camera Additions.pdf"). Built Nov 15 on 3367c8b5 from three scanned floor plans (JPG, 300 dpi) carrying the customer's hand marks: an X at each wanted indoor camera, and red MDF (266), IDF 2 (290) and two third-floor IDFs (313, 304). The task text: existing Video Insight NVR with Panasonic and other IP cameras; add outdoor cameras over the front parking lot and the back playground (cellular or wireless LAN) and more indoor cameras. No EDC design or calc.
- Scales guessed from classroom width (30 ft), snapped to 1" = 30' (11x17). Closets existing, network by others, existing racks; B01 has no closet, so risers to MDF and IDF 2 are marked on it.
- Built: 14 i-PRO WV-S22500-V3L indoor domes at the X marks (they record to the existing Video Insight server, so i-PRO to match), 2 i-PRO WV-S8544L multisensors on two pole "closets" (Front Lot Pole, Playground Pole: guessed south and north of the building, no site plan) linked back by PTP radio pairs (library M15) to the building wall, homed to MDF. 16 Video Insight camera licenses by `bom add` (part number unknown). 20 Devices, 17 Pages, job check passes.

1. GAP A pole closet keeps a NetWay switch with nothing on it. The two building-wall radios first homed to Front Lot Pole (see 2), `closet land-all` made SW-Front Lot Pole-2 for them, and after I sent them to MDF it stayed: gear list says "Switches 0 drops", the BOM still bought 3 NetWaySP4BTWPX. `gear reset` says "no changes of yours". Cleared with `gear hide ... netway:2`. Pole switches made by land-all should go when their ports empty.
2. GAP The building-side radios (floor 1, no closet on that floor) homed to the nearest pole closet, not the building's closet: the riser read "Wireless Link: PTP-1-04 to PTP-1-03 to Front Lot Pole", a pole linking to itself. A pole should take only the Devices sent to it; a radio paired by --aim with the pole's radio should never home to that pole.
3. GAP Library M15 point-to-point radio prints Manufacturer TBD and Part Number TBD on the BOM.
4. GAP No Video Insight VMS: the job adds i-PRO cameras to an existing Video Insight server, and Plot has no VI camera license line to buy (Verkada and i-PRO MonitorCast have theirs). Added 16 by `bom add` with the part to confirm.
5. NOTE The plans are picture plans, so every Location was typed by hand (Issue asks for it, as it should).

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

- 1 FIXED 6bd90094: a NetWay Plot made in a pole goes when its last cable leaves (its Device sent to another closet). A NetWay placed as a Device or typed stays. The saved job's hidden netway:2 is left as it is.
- 2 FIXED 6bd90094: a pole enclosure is never a floor's nearest or main closet; it takes only Devices sent to it (unless the job has no other closet). Building radios on a floor with no closet now home to the building's closet.
- 3 FIXED 6bd90094: M15 is Ubiquiti NS-5AC-US (the part EDC's Englewood calc and job 79 used), note 2 now says it runs from its 24 V passive PoE adapter. Its beam now comes from the NS-5AC entry (45 degrees, 15+ km).
- 4 FIXED 6bd90094: when a closet's contents, a gear edit or a Device's words name Video Insight, each non-Verkada camera EDC buys takes one i-PRO IPSVC-UL (Video Insight single camera license and maintenance). A typed IPSVC-UL line stands. On this job: type "Video Insight Server (Existing)" in the MDF contents and drop the hand line. Multisensors count one license each (i-PRO's per-channel rule not checked).

## FIXED (KAL-606 hand-fix thread, round 3)

4. Changed: an i-PRO or ADVIDIA camera buys no IPSVC-UL. i-PRO says Video Insight has "no camera license fees when using i-PRO and Advidia cameras". Only a third-party camera on the Video Insight server buys one. So this job's 16 i-PRO cameras buy none; drop the hand line if it is still there. Test: test/rebuild-gaps-141.test.ts.
