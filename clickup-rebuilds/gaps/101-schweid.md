# Job 101: Schweid & Sons plant: cable and install 5 owner-furnished cameras (ClickUp 86aj81tk0)

- Job: jobs/Schweid and Sons/ ("Schweid and Sons.pdf"). Built Nov 14 on bf4c8522 from the System Surveyor layout (Jul 10 2026), which is a phone photo of a marked-up plant plan with four camera markers (no models, no cones) and the cabling notes; camera 5 and the second IT room are hand-drawn in blue pen. SOW and photos not downloaded. 9 Pages, job check passes.
- Built: plan = the photo (xref 23), `clean-scan --photo on`, scale guessed (about 200 ft wide), NTS. IT Closet 2 at the IDF/MDF marker (cameras 1 to 4); IT room at the blue pen dot (camera 5). Both closets existing, network and rack by others. Five cameras on N1 retyped to owner-furnished rows, `device status owner`. Headings guessed (the layout has none). BOM rows: 5 RJ45 male plugs, 5 keystone jacks. Three notes from the layout text.

1. FIXED (lead thread, Nov 14: library Typical N33, a camera the owner furnishes, model unknown, drawn as a plain dome on the ceiling; `device add --block C --typical N33`; the BOM buys no camera and leaves its maker and part blank) No owner-furnished or unknown-model camera Typical. Block C pulls Verkada N1 (CD43); retyping its rows to "Owner OFE" makes Issue warn that the drawing still draws a CD43 and its mount. A "camera by owner, model unknown" part that draws a plain dome would fit cabling-only jobs.
2. OPEN No cabling-only job mode: the set still prints camera details (O pages) and licenses logic for a job that only pulls and terminates CAT6. Plot can mark Devices owner-furnished, but not "this job is cable and terminate only".
3. NOTE No termination choice per run (male RJ45 plug at the device end, keystone jack in the closet, no patch panel); typed as BOM rows. The cable schedule still assumes a jack and patch cord at the camera.
4. NOTE The layout's pen marks ("IT", "IT CLOSET2", "5") survive clean-scan, which is right (pen marks are not specks); they now sit beside Plot's own labels.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 9 Pages, check passes.
- 2 still: no cabling-only mode.
- Owner-furnished OFE rows on N1 warn that the drawing still draws the CD43 and REC-2 (same as 85: an owner row should not warn).

FIXED 101-2 in part (Polish thread, Nov 15): an owner-furnished camera or intercom (`device status owner`) no longer buys its Verkada license; door licenses still count whoever furnishes the reader, as before. With N33 (owner camera, model unknown) and every Device marked owner, a cable-and-terminate job now buys only cable, terminations and typed rows; `schedule licenses none` remains for a job that wants no license section at all. No separate job "mode" was added: the camera detail page stays, since it shows where and how the run lands (Schneider prints owner-furnished details too). The OFE "still draws a CD43" warning was fixed in b557684c (gap 85).
