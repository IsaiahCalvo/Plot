# Noor-Ul-Iman School, Add-on Cameras (ClickUp 86ac72trq, Oct 2025): gaps found rebuilding in Plot

Spare taken by the Noor-Ul-Iman thread after #6. Job: /mnt/project-files/clickup-rebuilds/jobs/Noor-Ul-Iman Add-on (issued PDF beside the PLT, 11 pages, Issue gives no warnings). Work files: ../22-noor-addon/work/.
Original: one System Surveyor layout PDF (aerial photo, 6 Verkada cameras: EDC-01/03 CD43-E, EDC-02 CD63-E, IDC-01 CM42, IDC-02/03 CD43 back to back in the hallway, callout boxes). Photo tour and Elements PDFs not pulled (call budget). ClickUp calls: 3 (filter, get_task, 1 download).

## Built
Site Plan B01 on the cleaned aerial at 1" = 40' (scale from the 9 ft parking stalls), 6 cameras with old tags, view cones, home runs to an existing IT room, 8 notes; Patching, existing-conditions wall layout (network by others, existing rack), Cable Schedule (61-92 ft), BOM, Camera Schedule, 4 camera Typicals (N1 CD43 ceiling, N2 CM42, N3 CD43-E L-bracket, N4 CD63-E L-bracket). Desk opens it clean.

## Gaps
1. OPEN The survey's old symbols, cones and callout boxes are baked into the aerial picture. Plot has no way to wipe them (no Wipeout/mask over a raster plan, no "clean old marks"). WORKAROUND: cleaned the PNG outside Plot (OpenCV inpaint, work/clean.py); smudges stay on the roof. Isaiah's ask "replace its symbols with professional symbols" needs this for System Surveyor exports: a Wipeout shape (AutoCAD WIPEOUT) or a mask that prints the plan's own background.
2. OPEN (same as #6 gap 1) No CD63-E exterior wall Typical; Duplicate of N16 retyped (and #6 gap 2 bug hit again: the wiring replace reset the parts rows).
3. NOTE No interior floor plan on the task: the three interior cameras sit on the aerial roof at the survey's spots. A building outline or interior plan would be needed for a real set.
4. NOTE An aerial has no printed scale; `sheet scale --length "527'" --snap "1\" = 40'"` worked well from a stall count.
5. NOTE Observe cones for exterior cameras reach far past the property (CD43-E ~70 ft) and hallway cones pass through walls (see #6 gap 6). Used Recognize for the hallway pair.

## Open facts for Isaiah
- Which room is the IT room (switch ports), and is this the same building as the 2026 remote-campus job (#6)? The 2026 plan is about 82 x 79 ft; this building is about 145 ft long, so probably the main building.

## Floor plan walk, desk vs issued PDF (Nov 3, thread "Walk rebuilt jobs' floor plans")
Method: copy of the PLT, desk in Chromium vs `plot page render` per plan Sheet; screens and all jobs in clickup-rebuilds/floor-walk/.
- B01: desk moved Notes to bottom left (over the aerial) and saved; Issue prints them top right (also over the aerial). Rest matches.

## Nov 9 audit fixes (fixer B, wfix build 120dcede)
- `plot front revision "Noor-Ul-Iman Add-on" --edit 0 --put-in C01`.
- `plot shape wipeout "Noor-Ul-Iman Add-on" B01 --box 11.36,7.92,7.62,3.18 --color 777e99`: the roof (the color is the roof's own median) now prints as one clean tone under the 3 interior cameras, in place of the inpaint streaks. The aerial was NOT placed again: placing it again moves the plan under the Devices (Avon gap 11).
Re-issued `Noor-Ul-Iman School, Add-on Cameras.pdf`: 12 pages, 0 warnings.
Left:
- Smudges remain on the grass and road beside the building (old cone streaks). A flat wipeout there would look worse than the streaks. The real fix is to clean the picture again, outside Plot or with a texture-aware wipeout.
- For Isaiah: the PP-1 patch panel and NM2 manager are bought by EDC in an IT room whose network is by others. Keep them, or `plot gear set ... --by others`? The original does not say.
- Code: the Notes block prints top right over the aerial and Issue does not warn.

## Nov 9 look fixes
Backup: scratchpad fixbak/look/Noor-Ul-Iman Add-on/.
- Aerial rebuilt from work/aerial.png (work/aerial-clean2.png, scripts scratchpad lookB/noor/stepA.py, stepB.py): callout frames, words and arrows filled from their edges; cones, icons and tags replaced with roof, path and ground copied from beside them (roof seams line up). No smears. Same size, so `sheet plan B01 --file aerial-clean2.png` kept the placement. The flat grey roof wipeout was deleted (`act selectItems` + `deleteSelection`).
- Notes moved off the aerial to the top margin (`act movePlan` dy 0.95 for plan and devices, `act resizeNotes` 24 in wide at 6.5,0.1).
- Exterior cones drawn at the original's size: `device view C-1-01 --reach 30`, `C-1-02 --reach 35`, `C-1-03 --reach 30` (were 58-72 ft).
- MDF tag moved up off the "TO MDF" words (`closet spot MDF --sheet B01 --at 13.3,10.3`). Further away Plot warns the home runs end 40 ft from the tag, so it still crosses one route line.
- Issued Noor-Ul-Iman School, Add-on Cameras.pdf: 12 pages, warnings 0 -> 0.
- Left: the original's boxed purpose callouts are not redrawn. Pale cone colour: code.


## Nov 9 look pass 2 fixes
Fixer 1. CLI: scratchpad/w33 (now at f5fbec59, PR #193 merged: wall layouts pack onto fewer pages and the {sheet:schedule:..} note warnings are gone). Backup of the .plt: scratchpad/fixbak/look2/<Job>/.
- Six cameras bunched in a tenth of the sheet: the site plan is now twice the size. `sheet plan "Noor-Ul-Iman Add-on" B01 --file .../22-noor-addon/work/aerial-clean2.png --crop 950,420,3650,2150 ...` (same picture, cropped to the building, its drive and the play area), `sheet scale ... --from 7.225,10 --to 22.748,10 --length "284.58'" --snap "1\" = 20'-0\""` (the same 527 ft across the full picture, now read at 1" = 20'), `act movePlan` B1 dx 1.15, dy 1.9, then `sheet plan ... --crop 950,420,3650,2040`. Cameras, cones, home runs and the MDF tag scaled with the plan. The building is about a third of the sheet and every bubble is clear of the others.
- Cable Schedule checked before and after: 6 runs, 452 ft, each row the same (81, 61, 92, 71, 66, 81 ft).
- Issued `Noor-Ul-Iman School, Add-on Cameras.pdf`: 12 pages, 0 warnings. Looked at page 4.
- Left: the aerial is soft at this size (it is the survey's screenshot). Pale cones and the thin system diagram: code.


## Nov 10 look pass 6 (job-side fixes, build 6f707add)

- Street address on the cover and title block: SKIPPED. No street address in this gap log nor in 22-noor-addon/originals/layout.pdf or work/. Not guessed. Job not changed, not re-issued.

## Nov 10 content check (checker B, build a0a755f8 v310)
MATCH, job not changed. layout.pdf: IDC CD43 x2, IDC CM42 x1, EDC CD43-E x2, EDC CD63-E x1; spots and purposes (parking lot, playground, main entrance exterior, entrance inside, hallway both ways) agree. Old tags EDC-01..03, IDC-01..03 are held in the job but print nowhere (by design). Assumed and not in the original: ACC-MNT-REC-2 recessed mounts for the two CD43, 3-year licenses, IT room.

## Nov 10 spot read fixes
Backup: scratchpad fixbak/spotB/ (the job's folder). Faults: audit-nov9/look11/spot-B.md.
- No change, not re-issued. Nothing in the spot read is job data the source can settle: "To Ditek Surge Protector in IT Room" is the library Typical's fixed wording (code); Wall Type on the wall cameras and the site address are in no original (no wall material or street in the source text; not guessed); the junction box maker and part stay TBD by design; "TO MDF" over a backdrop word, the tables-only G01 and the N1 note sentence are code.
