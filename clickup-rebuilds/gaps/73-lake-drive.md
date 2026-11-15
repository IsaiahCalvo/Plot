# Job 73: Mountain Lakes BOE, Lake Drive School: i-PRO cameras and Mercury access control (ClickUp 17tn9e9uy8x, page 3 of design.pdf)

- Job: jobs/Lake Drive School/ ("Lake Drive School, Video Surveillance and Access Control.plt", "Lake Drive Video and Access Control.pdf"). Built Nov 14 on 853a7a12. 17 Pages, job check passes.
- Originals: 71-mountain-lakes/originals/ (design.pdf page 3, bom.xlsx sheet "Lake Drive"). Work: 71-mountain-lakes/work/ (ld-clean.pdf: the three floor plan pictures, one per page, flipped upright; pairld.py, assignld.py, devsld.json, rowsld.json, lenld.sh).
- Built: 26 cameras (21 WV-S22500-F3L, 5 WV-S8544L corner arm), 3 card reader doors (HID MT15), 3 door contacts, 1 Aiphone IX-DV at AC-EXT-3, one MDF (lower floor by the Main Office, field verify) with LP1502 + MR52 + MR16IN (calc: LP1502 + 1 MR52), the district's NVR-RL-2-72TB-V3, 100 credentials.
- Same Typical gaps as job 71 (gaps 1, 2, 7, 9 there).

1. OPEN (shared, as job 70) A Device on a floor with no closet gets no cable length: Plot does not measure a run up or down to a closet on another Page unless that floor has its own closet with a backbone. The calc says one closet, so the mid and upper floors (22 runs) home to the lower-floor MDF. WORKAROUND: typed --cableLength from each Device to the MDF spot, floors laid over each other by their picture corners, plus 14 ft a floor (lenld.sh). C-2-10 (MS-EXT, mid floor corner) types 320 ft, over the 295 ft PoE limit: field verify, or an IDF on the mid floor.
2. NOTE The plans are 1997 pictures with no scale. Scale from door leaves (3 ft) and stair treads: 1" = 16' on EDC's page. All three Pages print at 3/64" = 1'-0". The first `sheet plan` picked 1/16" for two of them; --scale set them alike.
3. NOTE AC-EXT-3's red door box was not found by the shape pass (it holds the intercom icon); placed by hand from the picture.
4. NOTE Plot adds an MR16IN for the 3 door contacts; the calc lands them on the MR52 inputs (1 MR52, sensors supported 13). Same as job 71 gap 4.

## Nov 14 (PR #391)
- Gap 1: Plot already has a tool for this: `closet spot <job> MDF --sheet B02 --riser --at x,y` marks where the riser passes on a floor with no closet. Cables on that floor then measure to it and add 14 ft per floor. On a copy with the typed lengths cleared, it took floor 2 from 21 blank lengths to 5 (the 5 left are floor 3, which needs its own riser spot). job check's blank-length result now names this command.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 18 Pages, check passes. The R1 i-PRO swaps cleared three warnings. 1 not re-tested.
