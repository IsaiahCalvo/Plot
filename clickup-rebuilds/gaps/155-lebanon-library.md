# Job 155: Lebanon Library, 4 Verkada cameras (ClickUp 86agem8bx)

- Job: jobs/Lebanon Library/. Built Nov 15 on lead c4034192. 10 Pages, job check passes, Issue has no warnings.
- Sources: System Surveyor layout PDF (3 pages: Exterior, Fl 00, Fl 01, hand-sketched outlines, NTS) and the Verkada calc (2 CD63-E, 2 CD53, Aruba 1930 24G switch, conduit and "building challenges" lines). The 20 MB "5 Surveys" PDF was not downloaded (the 3-survey file holds the final design).
- Built: B01 Basement and B02 First Floor, both NTS (working scale guessed at 40 ft across). 2 CD63-E on the front (exterior page spots, drawn on B02 since it shares the outline), CD53 at the desk, CD53 in the basement by the exterior door. MDF in the office where the survey puts the switch. Basement run typed at 60 ft (no plan link between floors). Counts match the calc.

1. GAP A 4-camera job gets a full head end: 12U wall rack, 2U cable manager, patch panel, PDU and a 2000 VA rack UPS. The calc buys only the switch. And `closet wall --rack none` drops the switch as well (gear list goes empty, cables unlanded), so there is no "wall-mounted PoE switch, no rack" choice for a small site.
2. GAP Mounts differ from the calc: Plot buys ACC-MNT-REC-2 (recessed) for the CD53s where the calc buys ACC-MNT-CJBOX-1 (circle junction box), and 2 L-brackets + 2 square boxes for the CD63-Es where the calc buys 1 of each (one is a wall camera, one sits above a set-back door). Mount per Device follows the Typical, not the spot.
3. NOTE Plot picks an 8-port Instant On 1930 (JL681A); the calc buys the 24-port JL684B. 8 is enough for 4 cameras; recorded in case EDC standardizes on the 24.
4. NOTE The calc's "Conduit & Installation" and "Extra Install (Building Challenges)" lines have no home in Plot's BOM (labor items); left out.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1 FIXED 868b0be7: four drops or fewer on one 8-port switch (auto rack, no fiber or recorder) take a VPM-4 wall mount with the switch and patch panel, no manager, PDU or UPS. --rack none keeps the switch on the wall (checked on this job).
- 2 OPEN: mounts follow the Typical.
