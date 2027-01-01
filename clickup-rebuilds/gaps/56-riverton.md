# Job 56: Township of Riverton, municipal building, police, fire house and grandstand cameras (ClickUp 86akafu9v)

- ClickUp: read only. Originals in 56-riverton/originals/: layout-pd.pdf (System Surveyor export on a photo of a hand sketch with dimensions), layout-grandstand.pdf (export on a street photo of the grandstand), calc-pd.xlsm, calc-grandstand.xlsm, sow-pd.docx. Not downloaded: the grandstand SOW and twelve site photos.
- Job: jobs/Riverton Twp/ ("Township of Riverton, Municipal Building, Police, Fire and Grandstand Cameras.plt", "Riverton Municipal and Grandstand Cameras.pdf"). Built Nov 14 on 0f45956b.
- 17 pages on 11x17. `job check` passes 10/11: the cones check fails for the 4 grandstand cameras on the photo Sheet (same as job 54).
- The design: PD calculator 4 CD53-E (L-bracket, square JB), CD43-E, 2 CM42 (mini JB), CF83-E (30° angle mount), CB53-E, TD53 intercom, 5-year licenses; grandstand calculator 2 CD43-E + 2 CD53-E on circle JBs, conduit allowance. SOW: cameras split over the Municipal Building (CF83-E, CD43-E), Police (3 CD53-E, 2 CM42) and Fire House (CD53-E, CB53-E), each on that building's own network.

## How it was built
1. B01: the sketch photo placed --fit; working scale 23 px/ft off the sketch's 63 ft PD front (my measure), printed NTS (a sketch). B02: the grandstand photo, NTS, cable lengths typed (70 to 110 ft, my guess).
2. Spots, tags and aims from the exports (work/spots.json; label offset + assignment). Survey bullet named CB52-TE/CB53-TE; calculator and SOW say CB53-E, used.
3. Four closets, each owner network, wall and rack existing: Municipal Building, Police, Fire House, Grandstand (rooms field verify).
4. Typicals from the library, a camera swapped in where the library mount was right but the camera wasn't (`swap-part --from`): N1 CD53-E L-bracket + SJBOX, N2 CD43-E L-bracket + SJBOX, N3 CD53-E CJBOX, N4 CD43-E CJBOX, N5 CM42 MJBOX, P1 CF83-E angle mount, Q1 CB53-E, A1 TD53 at the PD entrance on existing door hardware.

## Plot vs the design
- Every camera, mount, license and the intercom match the two calculators combined. Plot adds one Ditek on the bullet.
- Beyond the design: four closets, risers per building, schedules, details.

## Plot gaps and faults
Broken
1. Same as job 54: a photo Sheet has no "elevation" kind, so its cameras fail the cones check and it prints a north arrow.
2. `typical new --from-library N16` a second time is refused ("Edit N16 instead"); there is no duplicate, so a second variant of one library detail took a different library Typical plus `swap-part`.

Missing
3. No intercom-only Typical (a TD53 on the owner's existing door hardware): A9 rows set to existing by hand.
4. Closet labels read "Police IDF (Police Department (field verify))": a room note in the room field nests brackets.

## Open (EDC's picks, logged, never asked)
- Which PD/FD camera is which per the SOW (FCAM-008 parking lot = Fire House corner; FCAM-002 = PD).
- Grandstand closet place and lengths; working scale 23 px/ft.
- Not judged in a separate look pass yet.
