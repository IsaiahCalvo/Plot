# Job 39: City of Elizabeth, recreation center gym sound (ClickUp 17tn9e9kuma, status "missing / awaiting detail")

- ClickUp: read only. Original in 39-elizabeth-gym-av/originals/add1-e-dwgs.pdf (Addendum #1, E-100 and E-501 printed on letter, vector, text as outlines).
- Job: jobs/Elizabeth Gym AV/ ("Interior Fit-Out of Recreation Center.plt", "Elizabeth Gym AV.pdf"). Built Nov 13 on Plot PR #356 head db2a8340.
- 9 pages. `job check` passes all 11 checks; 9 cable rows, every length measured.
- Scope from E-501 detail 7 and the E-100 note 24 marks: 4 ceiling-hung JBL AC899 (S boxes), 3 Rauland ACC1412 horns on the west wall, 2 mic/line wall plates (M boxes, NE and SW corners), the "Gym Sound Equipment Cabinet" by Storage 107 (EWR-16 with 2 SLXD4D, 2 UA820, MM12R, Core 8 Flex, CX-Q 2K4, 2 EB-1, UD-3 as BOM rows).

## How it was built
1. Plan: E-100 plan 1 cropped from the letter print, scaled off its bar scale (24 ft = 56.6 pt), snapped to 3/32" = 1'-0". Display faded (the electrician's whole plan is one black ink, so no strip).
2. Devices at the plan's own S, M and horn marks. V27 and V3 key rows retyped to JBL AC899 and Rauland ACC1412 (work/V27.json, V3.json).
3. Two home runs to the cabinet (west wall, east side). Plot's TPU60B amp retyped to QSC CX-Q 2K4, its UTI1 hidden.

## Plot gaps
Missing
1. No ceiling-hung loudspeaker Typical: V27 draws and words a Bogen wall bracket ("fix the speaker's own bracket to the wall", CK10). **Typical V28 (JBL AC599 hung from the steel) added Nov 13, commit c130d075.**
2. No mic/line input wall plate Block or Typical: plates are Data outlets with U4, so the riser says "To Data Outlets" and lands them on the amplifier, not the mixer. **Typical V29 (wall mic plate, cable U6/U7) added Nov 13, commit c130d075.**
3. No AV rack head end (mixer, DSP, wireless receivers, antennas in a wall rack): Plot draws a Bogen paging head end (TPU60B, UTI1) and a patch panel and switch by others nobody asked for. The rack items are BOM rows only; the riser can't show the mixer or DSP. **Typical V30 (sound rack) added Nov 13, commit c130d075.**
4. The riser is titled "Paging Riser" for a gym sound system. **Fixed Nov 13 (PR #368): a paging-only job with mic or line inputs and no paging station is titled "Sound System Riser".**
5. `device add --typical none` fails ("Typical NONE is not in this Project"); `--typical ""` works. **Fixed Nov 13 (PR #368).**
6. Plan text is outlines, so `plan text` finds nothing; marks read by eye.

## Open (EDC's picks)
- Counts are the drawn symbols (the task says to confirm): 4 speakers, 3 horns, 2 plates.
- Model names as labeled on E-501 ("Core Flex 8" bought as QSC Core 8 Flex).
