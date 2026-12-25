# Job 33: Hoboken School District, Jackson Street Pre-K (cameras)

ClickUp task 86achdvt1, "Hoboken School District - New Building (Video Surveillance, Access Control, Paging, Alarms, Lens All Systems)", Intake Form list. Budgetary design for a new school. Plot job: `jobs/Hoboken Jackson St Pre-K/Jackson Street Pre-K School.plt`, built on S/w33 (e932a70d). 10 pages, Arch D. `job issue`: 1 warning (MDF wall marked existing). `job check`: 11 of 11 pass.

## Sources (33-hoboken-jackson-st/originals/)
- plan-set-it-markups.pdf: architect's vector CD set, 42 x 30 in. A1.11 Floor Plan Level 1 and A1.12 Floor Plan Level 2, both 1/8" = 1'-0", plus A10.11 (door schedule, not used).
- camera-markup-layout.pdf: EDC System Surveyor export dated 10/27/2025, two pages. Scans of A1.11 and A1.12 with 6 cameras, cones and the District IT's blue hand marks (MDF, door buzzer entry system).
- camera-elements.xlsx, verkada-calc.xlsm: camera IDs, models, mounts and the estimate (4 CD53, 2 CD53-E, 4 circle junction boxes, 2 L-brackets, 2 square junction boxes, 6 CAT6 runs, no switch, no licences).
- floor-plans-38-jackson.pdf: 2-page scan, not used.
- Not downloaded: two access control labor calculators. No door plan exists, so access control is not built.

## Choices
- Job number blank: the only number in the sources (2025.22) is the architect's.
- Plans printed at 3/32" = 1'-0". At the printed 1/8" the scope of work area (28.5 x 25.8 in) does not fit an Arch D Viewport. Plot's own pick was 1/16".
- Camera spots: the Level 1 scan was fitted to the vector sheet (affine, residual under 1.7 pt) and the five camera icons mapped to vector page points. CAM-06 on Level 2 was placed by eye from grid lines into the corner of Lobby #2 (about 1 ft sure).
- Headings read from the cones on the markup, to about 10 degrees. View angle 90 degrees.
- True north 65 degrees clockwise from sheet up, measured from the architect's north arrow. Project north is up.
- MDF spot: the plan's own "MDF 132" room. Network by the District (no switch on the estimate). Rack and switch set to "by the District" with no model; UPS, PDU and cable manager hidden. The patch panel stays as Plot's Panduit pick, marked by others: EDC's pick, not on the estimate.
- CAM-05 and CAM-06 (CD53-E, L-bracket on square junction box): library Typical N16 (CD43-E on L-bracket) with the camera swapped and the junction box row changed.
- Level 2 home run: the markup shows no cable routes. One square route is drawn on B02 from the camera to a point over the MDF, for length only, and the plan note says it is EDC's pick. Level 1 lengths are Plot's estimates on the true-scale plan ("Estimate: no route drawn").
- Notes on the plans say access control, paging, alarms and the door buzzer entry system are not on these sheets.

## Plot gaps and faults
Broken
- `plot device set "<job>" C-1-01 ... --mountHeight ""` replied ok ("Edit C-1-01: Mount height, then 5 more edits") but the Camera Schedule still prints 9 ft and 8 ft. The sources give no mount height. Expected: a blank cell, or a refusal that says the height comes from the Typical.
- Camera Schedule row C-1-03 prints Ceiling Type "Open to Structure" though nothing set it. `plot device set "<job>" C-1-03 --ceilingType ""` replied ok and the cell stayed. Expected: blank unless the user sets it.
- `plot typical swap-part "<job>" N16 CAM --from N19:CAM` swapped the camera row but left the heading "Verkada CD43-E Outdoor Dome - L-Bracket". Expected: the heading follows, or a warning to fix the subtitle.
- `plot typical edit "<job>" N16 --patch '{"parts":["Verkada, Outdoor Dome Camera, CD53-E", ...]}'` failed with "Plot did not make that change: Cannot read properties of undefined (reading 'trim')". Expected: a plain refusal that names the shape it wants (the parts rows come from the wiring's keyText; the fix was `spec from`, edit, `typical wiring`).
- `plot device set ... --typical N16` after the job already used N19 left N19 in the job with no Devices until `typical delete`.

Missing
- No way to drop the licence row: the Bill of Materials adds "Verkada 3-Year Camera License, LIC-CAM-3Y-CAP, 6" and the estimate lists none. `bom remove` only takes typed rows; `schedule licenses` only picks the term.
- No "by owner, model unknown" setting for a closet: a new MDF by the District had to be marked `--wall existing --rack existing`, which prints "Existing conditions, field verify" for a room not yet built. `plot gear set "<job>" MDF RACK-1-01 --model "By District" --by others` was refused ("Pick the rack size in MDF (MDF 132)'s card").
- No plan split or match line helper: A1.11 at its printed 1/8" needs two Sheets.
- Cones do not stop at the PDF plan's walls (the help says only walls drawn on the plan stop a cone). C-1-03's cone crosses the transformer vault wall. System Surveyor's cones on the markup do the same, so this matches the source but does not beat it.
- No command reads a scanned markup's icons; the scan-to-vector fit was done by hand outside Plot.

Awkward
- `sheet plan --at` sets the whole page's corner, not the corner of the cropped part, so placing a crop needs the crop offset worked out by hand. Re-placing the plan with a new crop does not move Devices; they were moved one by one with `device set --at`.
- `sheet notes --edit 2 "words"` fails with "Say what to change: --text"; with `--text` it then overwrote a general note because the numbers are those of the printed list, general notes first. `--list` first is needed.
- The architect's plan title with "1/8" = 1'-0"" had to be cropped off by hand so it does not disagree with the Sheet's 3/32".
- A new job starts on 11 x 17; `act setPrintPaper archD` has no plain command.
- The Cable Schedule's "To" column prints "SW-MDF port 1" for a switch by others whose ports EDC does not set.
- Wall layout key prints "PoE network switch, By District (by others)": the typed model and the by-others mark repeat each other.

## What the original shows that the rebuild does not
- The District IT's hand marks (X at the MDF, "door buzzer entry system" at the Main Entry, "door buzzer/cam entry system" at Lobby #2) are carried as plan notes, not as marks on the plan.
- System Surveyor's coloured icons by model. The rebuild has tags, a legend, schedules, a riser, a system diagram and mounting details that the original lacks.

## Open
- Access control, paging, alarms and LENS: on the task, no device plan in the attachments.
- CAM-06's spot is by eye, not fitted.

## Look pass 22 fixes (S/w33 at 24656241; backup of the job before them in S/fixbak/look22/)
Now 9 pages. `job issue`: no warnings. `job check`: 11 of 11 pass. Pictures: audit-nov9/bg-nov10/l22-hoboken-B01.jpg and -B02.jpg.
- Display: both plans `sheet display --tone color --opacity 50`. The plan sits back and the tags and navy runs lead.
- B01 re-cropped so the building is whole (crop 120,75,2400,2028). The architect's plan title with "1/8 in." sits just under the cut, so Jackson Street's name is still off the Sheet; "LIMIT OF WORK" is whole.
- B01 home runs: five routes to MDF 132, each Device its own route, sharing the Corridor 002/003 leg. Routes are EDC's pick (note 5). Lengths now 24 to 227 ft.
- Cones cut short where they crossed solid walls: C-1-02 11 ft, C-1-03 9 ft, C-1-05 15 ft, C-1-04 23 ft and 60 degrees, C-1-01 25 ft.
- Bubbles moved off names; MDF label moved into clear floor with a leader (`closet spot --label --tip`).
- B02 re-placed at 1/8 in. cropped to the Lobby #2 end and its route, with the architect's whole deck as key plan (`sheet key-plan --from-plan 100,70,2430,2050`). Route now follows the open walkway and the existing corridor. C-2-01 heading 290, 60 degrees, 18 ft.
- G01 taken out of the set (`sheet set G01 --in-set off`): it could only say "Existing conditions, field verify" for a new room. Note 5 on B01 now says the MDF is new and by the District.
- Licences: note 8 on B01 says they are not in the estimate.

New faults met in this pass
- `plot bom set "<job>" --ref LIC-CAM-3Y-CAP --description "..."` fails with "No loose item is \"LIC-CAM-3Y-CAP\"". No command marks a licence row by others or takes it off.
- `pathway add` joins every Device a route passes: four routes that share the last leg past C-1-04 each took C-1-04 as well. `pathway edit <ref> --devices C-1-01` put it right. Expected: a route given `--devices` keeps to them.
- Wall layout wording: no command changes "Existing conditions, field verify" on a wall page.
- `sheet plan` re-placed at a new scale leaves Devices and pathways where they were on the Sheet; each had to be moved or redrawn by hand.
- Cones still do not stop at a PDF plan's walls; each had to be cut short by `device view --reach`.

## Look pass 24 fixes (S/w33 at 0216e892; backup of the job before them in S/fixbak/look24/)
Still 9 pages. `job issue`: no warnings. `job check`: pass. Pictures: audit-nov9/bg-nov10/l24-hoboken-B01.jpg and -B02.jpg.
- B01: C-1-02's run no longer cuts five rooms on one slant. It drops out of Conference 121, follows Corridor 001 (which itself sits turned about 24 degrees on the plan) and joins the Corridor 002/003 leg. Cable Schedule length 229 ft (was 227). The run crosses the "CORRIDOR 001" tag, since the tag sits in the middle of the corridor.
- B01: C-1-02's bubble moved down and left into the room's open floor on a leader, clear of "CONFERENCE 121". It now covers a door tag (120A) and a wall type tag.
- B02: re-placed at 1/4 in. and cropped to the Lobby #2 end, the open walkway and the foot of the corridor (crop 1120,1590,2110,2012). The run leaves the plan at "TO MDF", so its length is typed (`device cable-length C-2-01 206`): 206 ft is what Plot measured on the whole route before the crop, nothing new. The Cable Schedule now says "Typed length" on that row. Notes 6 and 7 say so. Run moved off the "EXISTING CONCRETE OPEN WALKWAY" words; bubble below the guardrail on a leader; notes block moved under the plan.

New faults met in this pass
- `plot sheet plan "<job>" B02 --scale '3/16" = 1'-0"' --crop ... --at=...` with no --file replies ok and only crops: the --scale and --at are dropped without a word. Expected: re-scale the plan that is there, or an error.
- A home run that leaves a cropped plan has no way to carry its off-Sheet length but a typed cable length, and then the Cable Schedule row reads "Typed length" in place of "Home run to MDF, down 1 floor".
- After `sheet plan --file` at a new scale the Notes block stood over the plan and the run's "TO MDF" label; it had to be moved by hand (`sheet notes --move`).

## v347 (S/w33 at ddef27be; backup of the job before in S/fixbak/v347/)
Nothing changed in the job; re-issued on the new build. Still 9 pages, no warnings, `job check` ok, all 11 pass.
- G01 stays out of the set. The MDF is a known room (MDF 132), new and built by the District. `closet edit --verify on` means a closet nobody has found, which is untrue here, and `closet wall --wall` still has only new (EDC's plywood, Plot lays it out) or existing ("Existing conditions, field verify"). Neither says "new room by others".

Fault still open
- No wall state for a new closet built by others: the wall page can only print "Existing conditions, field verify".
