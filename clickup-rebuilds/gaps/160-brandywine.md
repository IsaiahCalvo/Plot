# Job 160: Brandywine Princeton assisted living: 38 interior Eagle Eye cameras (ClickUp 86acvz2f8)

- Job: jobs/Brandywine Princeton/ ("Brandywine Princeton Interior Cameras.plt"). Built Nov 15 on 582350c9. 15 Pages, job check passes.
- Originals (160-brandywine/orig): EDC's 4-page System Surveyor layout (Nov 24 2025) on the community's marketing floor plans (floors 1 to 3) and an HVAC balancing drawing of the second building with hand notes; the Eagle Eye calc (i-PRO Calc 3.3 used for Eagle Eye, Nov 25: 38 EN-CDUM-008a DM08 mini domes, 38 PR1 30-day cloud licenses, EN-SW28g + EN-SW20g switches, EN-BR520 CMVR 520 bridge/recorder, LENS UPS 1500 + shelf). Not pulled: SOW template, quote-405302, Google Earth image, the Oct 27 floor plan set.
- Task: add interior cameras to the existing exterior system.
- Built: icons by legend colour (work/build.py); floors 2 and 3 by eye from the FCAM labels, because the studio room fill is close to the icon blue. Counts match the calc and layout: 11 + 11 + 12 + 4 = 38. Closet "Tel Room" at RM TEL by the floor 1 elevator, EDC network. Floors scaled from 15 ft unit widths (guess), 1" = 30'-0"; the second building is NTS with 250 ft typed runs.

1. GAP No Eagle Eye products: no camera Block (DM08 mini dome EN-CDUM-008a), no CMVR bridge/recorder (EN-BR520), no Eagle Eye switches (SW28g, SW20g), no PR1 cloud license line. Built on the generic C Block with the model typed; Plot then buys an Aruba switch and no recorder at all.
2. GAP A model typed on the generic C Block keeps the Block's Axis maker and mount: the BOM prints "Axis EN-CDUM-008a" and buys 38 Axis TP3202 recessed mount kits for an Eagle Eye dome.
3. GAP Colour-only icon finding fails when a plan's room fills are near the icon colour (marketing plans with blue studio fills): 7 false hits on floor 2. Not a Plot gap as such, but a vector or SS import would avoid it.
4. NOTE (design) The calc buys a 24-port and a 16-port switch for 38 cameras in one Tel Room, and a LENS UPS 1500; Plot buys one 48-port switch and a rack UPS.
5. NOTE (design) Both scales are guesses (marketing plans and a balancing drawing).

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

2. Fixed in 090baec1: a camera model typed on a Typical drawn for another maker takes its maker from the model's shape (EN- Eagle Eye Networks, WV-/DG-/WJ- i-PRO, XN?-/QN?-/PN? Hanwha, CDnn Verkada, Mnnnn/Pnnnn Axis). The drawn maker's mount rows are not bought for it. Re-run on a copy of this job: "N1 Interior Fixed Mini-Dome, Eagle Eye Networks, EN-CDUM-008a, 38" and no TP3202.
1. OPEN: Eagle Eye head end (CMVR EN-BR520, EN-SW28g/SW20g switches, PR1 cloud licence) is not in Plot yet.

## FIXED (KAL-606 thread, Nov 16)

1. Fixed (KAL-606, branch claude/kal-606-rebuild-gaps-2): closet `--switches eagleeye` buys EN-SW28G/SW20G/SW10G by drops (24 ports a switch); a job with Eagle Eye cameras records to the CMVR 520 (EN-BR520); each Eagle Eye camera buys one EN-PR1-D30-36 (60 on a 5-year job). Test: rebuild-gaps-160-eagle-eye.
