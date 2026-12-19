# Job 68: Trenton Public Schools, Cadwalader School Verkada demo (ClickUp 86ad7mv7v)

- ClickUp: read only. Design "Trenton Demo Camera DesignSOW_022326.pdf" (3 pages: Central High School demo, Cadwalader School demo, both BOMs). I rebuilt Cadwalader (page 2). The two 74 MB zips (SOW, calculators, layouts for the 3 sample schools) were not downloaded. Central High School can be the next job from page 1.
- Job: jobs/Trenton Cadwalader School/ ("Trenton Cadwalader School, Video Surveillance and Intercom Demo.plt", "Trenton Cadwalader Demo.pdf"). Built Nov 14 on df9aae89.
- 14 pages on 11x17. `job check` passes 11/11. 14 Devices: CY63-E (EXT-1), 2 CD63-E (EXT-2, EXT-3), BZ11 horn, TD33 intercom, 3 CD63, 3 CY63, 2 CM42.

## How it was built
- Plan: the page's photo of the school plan on an aerial (handwritten notes in the photo stay; the design's vector circles and callouts stripped). Scale from a car (about 6 px/ft at 150 dpi), 1" = 50'. Spots from the design's red circles matched to their labels (linear assignment).
- Typicals: R1 CY63-E and R2 CY63 with YJBOX (rows replaced with --replace-parts; R2 made from R1's spec), N3 CD63-E L-bracket, N2 CD63 recessed, N1 CM42, A1 intercom (library A9, TD33 row, door contact, REX and strike marked existing; the design ties into the existing door power). BZ11 on a new Block (no Typical). Closet IDF (existing, school network and rack); Plot's AL600 lock power hidden. BOM rows: ACCX-TBL-3 answer station, lift. Licenses 5 years.

## Plot vs the design BOM
- TD33 + ACCX-TBL-3, 2 CD63-E + LBRAC, 4 CY63(-E) + YJBOX, BZ11, 3 CD63, 2 CM42, lift: same.
- Plot adds 3 ACC-MNT-REC-2 recessed mounts for the CD63 (design lists none) and weatherproof boxes.
- The design's "2 Cat6 runs" (new runs) vs Plot: every Device gets a run (13 runs); the design reuses the existing Cat5 for replaced cameras. Plot has no "reuse existing cable" per Device short of marking the Cable Type existing for all.

## Plot gaps and faults
1. `typical edit --replace-parts` with a row missing `maker`/`partNumber` crashes: "Cannot read properties of undefined (reading 'trim')". Giving empty strings works.
2. Drawn parts don't follow patched rows (YJBOX drawn as YPEND; TD33 drawn as TD53); no library TD33, YJBOX parts.
3. A device a Typical's camera model doesn't match (CY63 on a CY63-E Typical) is counted as the Typical's model in the BOM; a second Typical was needed.
4. No Verkada BZ11 horn Block or Typical (warns no back box, voltage, label).
5. No per-Device "reuse existing cable" for a camera swap.
6. The intercom Typical's BOM header row prints maker and part "TBD".

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 13 Pages, check passes.
- 1 FIXED (25ef50fb: replace-parts takes rows with no maker).
- 2 FIXED for YJBOX (R1 and R2 swapped to the library part); TD33 on A1 still draws the TD53.
- 4 still: HN-1-01 (BZ11) warns no back box, voltage or label; there is a BZ11 stencil but no Typical.
- 6 FIXED: no TBD intercom row on the BOM.
- 3, 5 still (no per-Device reuse-cable field).

## Lead thread, Nov 15 (e58806cd)
- 2 FIXED for the TD33: library part verkada-td33. `typical swap-part <job> A1 <intercom key> --part verkada-td33` draws the TD33 with its pigtail; the circuit check passes. Edit the TD53 words in the notes by hand.

## Lead thread, Nov 15 (8b3d11de): BZ11 FIXED
- Library V31, Verkada BZ11 network horn (PoE+ 802.3at 25.5 W, IP66, 7.8 x 10.8 x 11.3 in, BZ11 datasheet), outdoor CAT6 home run labelled HN-xx-yy from a weatherproof box through the gland. `block typical <job> HN V31` (or `device set <job> <horns> --typical V31`) clears the no back box / voltage / label warnings and the BOM row takes maker Verkada.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 2 FIXED and applied: A1 key 2 swapped to verkada-td33; notes that named the TD53 (guide pages, size, double-gang box) rewritten to TD33 words with no page refs.
- 4 FIXED and applied: HN-1-01 (and Block Verkada BZ11) on library V31. STILL: V31 warns 'Give HN-1-01 a Zone: a speaker in no zone hears no page' though the BZ11 is voice-down, not paging; cleared by typing zone Voice-Down (as 83). 15 Pages, check passes.
