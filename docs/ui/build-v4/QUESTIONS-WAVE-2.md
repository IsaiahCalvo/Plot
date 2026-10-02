# Wave 2 questions for Isaiah

From the merged reports' Questions sections, plus three the integration
raised. None is answered by the rulings in `docs/spec/v2/typicals-decisions.md`.
Where a builder went ahead, it built the recommendation.

## Front of set (`front-of-set/REPORT-2.md`)

- **drawing-list-cloud**: Should the newest column of the Drawing List get a revision cloud? Recommended: yes, as 550 Madison does.
- **blank-revision-columns**: Should the Drawing List show blank columns for future revisions, as SE-011 does? Recommended: no.
- **legend-typicals-table**: Should the Legend keep its Typicals table, even though Schneider's Legend has none? Recommended: yes.
- **reflects-changes-up-to**: Should the Revision Log keep its "Reflects Changes Up To" column? Recommended: yes.
- **check-print-replaces**: Should each new check print replace the last one? Recommended: yes.

## Risers (`risers/REPORT-2.md`)

- **riser-look**: Should every job's riser use SE-011's look, even where Columbia or 550 Madison draw it differently? Recommended: yes.
- **riser-idf-fiber**: Should Plot keep drawing the fiber from each IDF to the MDF, which Schneider leaves off? Recommended: yes.
- **riser-floors-per-sheet**: How many floors should one riser Sheet hold on a tall job? Recommended: six, so the labels stay readable (Columbia fits eight).

## Closets (`closets/REPORT-2.md`)

- **closet-sheet-size**: Should the wall layouts (G) and panel layouts (H) print on ANSI B, as Schneider's do? Recommended: yes, once the shared PDF writer can print ANSI B (Plot only has Arch D today).

## Schedules (`schedules/REPORT-2.md`)

- **ceiling-type-default**: Should a recessed camera's Ceiling Type fill in as Acoustical by itself? Recommended: no, leave it blank until someone types it.
- **speaker-amp-zone**: Once amplifiers have zones, should each speaker line land on a numbered zone? Recommended: yes.

## Floor plans (`floor-plans/REPORT-2.md`)

- **bubble-fill**: Should device bubbles stay filled white, so plan lines never run through the text? Recommended: yes.
- **room-area**: Should a room print its area? Recommended: only when the Sheet has a scale.
- **tag-stays-put**: Should a tag stay where you put it until something blocks it? Recommended: yes.
- **device-rotation**: Should Devices rotate, with a Rotation field? Recommended: yes.
- **match-line-partner**: Should a match line draw its partner on the other Sheet by itself? Recommended: yes.

## From the integration

- **pole-box-netway**: N13 still draws the NEMA 4X pole box around the NetWay switch, though the NetWay comes in its own outdoor box. Should the pole box go? Recommended: yes, draw the NetWay as the box and keep the surge protector in it.
- **lock-label-words**: The lock cable label says "To Lock Power Supply"; today's ruling writes "To power supply". Should the words change? Recommended: keep "To Lock Power Supply", Schneider's words.
- **exit-device-supply**: The latch-retraction exit device draws its own local supply (Von Duprin PS914), as 550 Madison does. Is that allowed under "door typicals never draw the lock power supply"? Recommended: yes, keep it, since it is the exit device's own supply at the door.
