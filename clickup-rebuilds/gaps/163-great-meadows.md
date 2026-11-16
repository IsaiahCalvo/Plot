# Job 163: Great Meadows Regional Schools LENS (ClickUp 86acd8tda)

- Job: jobs/Great Meadows LENS/. Built Nov 15 on 8afaaded from EDC's System Surveyor LENS layout (4 pages over the architect's PSA plans: Middle School, Central Elementary floor 1, Central floor 2 + basement, Liberty School). The paging layout (41 MB) was not used. 21 Pages, `job check` passes.
- Built: B01 Middle School, B02 Central floor 1, B03 Central basement (LL), B04 Central floor 2, B05 Liberty; each `sheet own-site` with its own building. One head-end closet per school (MS LENS, CES LENS, LIB LENS) spotted where EDC drew the controller; riser marks on B03/B04.
- Devices, all matching the SS legends: 26 ST-E and 32 ST-I (LENSRECT37B), 3 LENS IP, 3 LDB (PoE lockdown / panic button), 3 BB for EDC's LENSBE1. Icons were read from the raster pages by legend colour, E vs I by icon shape (horn = E), the ones under magenta ovals by eye.
- Scale: the SS page shrinks the architect's sheet. Worked out from the PSA title strip height (840 pt on the page, taken as 23 in on a 24 x 36 sheet, so 36.5 pt per architect inch): MS 1"=20' gives 1.83 pt/ft, 3/32" gives 3.42, 1/8" 4.56, 3/16" 6.84. A guess, about +-10%; snapped to the next standard scale that fits.

1. GAP No one-button LENS box. EDC's legend has LENSBE1 beside each controller; Plot has BB (2 Buttons, Saginaw SCE-8N604LP) and BB (4 Buttons, LENSBE3) only. Used BB 2 with a Location note; the BOM buys three 2-button boxes.
2. GAP Plot adds 6 LENS expansions (2 per school, EXP-1-01 to -06) on a design that shows none. Each head end lands only 1 or 2 RECT37 strobes at 80% (LENS Device Schedule: head end 2.5 A of 4 A), so 52 strobes go to added EXPs. Either EDC's head end carries more strobe load than Plot thinks, or EDC's design leaves the EXPs out. Not verified which; worth a look at the RECT37 draw Plot uses. The added EXPs have no Location.
3. GAP The auto-EXP note lumps all schools into one line: "Plot adds EXP-1-01 ... and 2 more beside LENS-1-01 for 52 strobes". The schools are separate systems (own-site Sheets), but `autoExpNote` (lens-check.ts) names only the first head end. It should say per site: 2 beside LENS-1-01, 2 beside LENS-1-02, 2 beside LENS-1-03.
4. GAP Strobe Typicals on a new LENS job start wrong: every ST-I takes X5 (head-end relay) and every ST-E X6 (expansion), then check asks to swap 28 of them (X14 / X13) by tag. Plot already knows where each strobe lands; it could pick the Typical itself, or offer one command to apply the swap.
5. GAP Each LENS head-end closet buys a VPM-4 rack and a 24-port Panduit patch panel (3 of each) though the switch is the owner's and EDC's design is a wall cabinet beside the controller. A closet that holds only a LENS head end and lands one PoE button needs neither.
6. GAP Tags run on across the three schools (ST-E-1-01 to ST-E-1-26, LENS-1-01 to -03), as job 156. Per-school numbering would match how the schools are installed.
7. GAP A System Surveyor page that shows the architect's sheet shrunk keeps the architect's scale note ("1" = 20'-0"") under Plot's own 1" = 40'-0". `sheet plan --printed` assumes the page prints at that scale; an option to say "this page shows a 24 x 36 sheet" (or a shrink factor) would set the true scale instead of a hand worked guess.
8. NOTE EDC parks each controller and its BE1 in white space above the plan (room not chosen). Plot's closet tag sits there too, so cable lengths to it are rough.
9. GAP Two Sheets that crop the same PDF page share one Drawing Scale. B03 (basement, 3/16" on the arch sheet) and B04 (floor 2, 1/8") are two drawings on SS page 3; setting B04's scale turned B03 into 1" = 12'-0 3/8" with no warning, even with `--pages this`. Cause: `calibrateDrawingScaleOn` (model.ts) carries the scale to every Sheet whose underlay has the same bytes and page ("the page is one drawing"). Same on job 164. Worked round by placing B03 from a copy of the page with other metadata (work/ces-basement.pdf). Fix idea: carry the scale only to Sheets whose crop overlaps this one, or say so in the reply.
10. NOTE `sheet add --floor B` is refused (LL works). Fine, the message says what to type.

## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)

2. Not a Plot fault as far as the numbers go: Plot's RECT-37 draw is Tomar's published 0.79 A flashing at 12.8 VDC, and the LENS IP head end's AL400 at 80% holds only a few of those, so 17 to 20 strobes per school need two LENSEXP-2 each. If EDC's designs leave the EXPs off on purpose, put "No EXP" in a head end's Model and Plot stops adding them.
3. Fixed in ab539cce: one auto-EXP note per head end. Re-run on a copy of this job: "EXP-1-01 and EXP-1-02 beside LENS-1-01 for 17 strobes", "EXP-1-03 and EXP-1-04 beside LENS-1-02 for 20", "EXP-1-05 and EXP-1-06 beside LENS-1-03 for 15".
   Also fixed in ab539cce (found while checking): every head end and every EXP hung on the first school's closet wall (MS LENS). Now each head end hangs in its own closet with its own site's EXPs, buttons and strobes.
5. Fixed in ab539cce: a closet on the owner's network with 4 drops or fewer, no fiber and no recorder uses the owner's rack. No VPM-4 rack or patch panel is bought; the BOM prints "Existing Rack (by others)".
9. Fixed in 13c9a186: a scale measured off two points on a Sheet is now marked as that Sheet's own. Another Sheet of the same page whose crop overlaps it by less than half no longer overwrites it. A floor cut in two still shares its scale: the second piece never had one measured on it. Your work-round copies of the page can stay.
4, 6, 7: OPEN.

## FIXED (KAL-606 hand-fix thread, Nov 16)

6. Fixed: each building numbers its own tags from 01 (KAL-632, 8bebe6e4), and each own-site Sheet now counts as its own school even when it was saved with no building typed, so each school starts at ST-E-1-01. Test: test/rebuild-gaps-163-tags.test.ts.

## FIXED (KAL-606 hand-fix thread, round 2)

9. Fixed the cases 13c9a186 left open: a Sheet whose scale was placed from the printed one (sheet plan --printed --scale), not measured off two points, still lost it when the Sheet beside it on the same page was scaled, and so did a whole-page Sheet beside a crop. Now another Sheet of the same page keeps its scale when, before the step, it read the page at a different real size than this Sheet (a 3/16" basement beside a 1/8" floor), or when it shows the whole page with a measured scale and this Sheet shows a crop. A floor cut in two still shares one scale. Either way the sheet scale reply now names every other Sheet of that page it changed, and says which kept their own. Test: test/rebuild-gaps-163-scale.test.ts.
