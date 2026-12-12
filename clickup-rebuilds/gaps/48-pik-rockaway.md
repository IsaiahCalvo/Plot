# Job 48: PIK Respite Center, Rockaway, Verkada cameras and wireless motion (ClickUp 17tn9e9vcpz)

- ClickUp: read only. Originals in 48-pik-rockaway/originals/: layout.pdf (System Surveyor, John Melluso, Nov 10), sow-cameras.docx, sow-alarm.docx. Not downloaded: the two calculators (.xlsm).
- Job: jobs/PIK Respite Rockaway/ ("PIK Respite Center, Rockaway.plt", "PIK Respite Center Rockaway.pdf"). Built Nov 14 on 0f45956b.
- 11 pages on 11x17. `job check` passes 11/11.
- 7 Verkada CM42 (N7), BP32 wireless alarm panel in the MDF, 2 QM11-W wireless motion sensors (one per bathroom, SOW).

## How it was built
1. Plan: the survey's plan is a phone photo of a printed tenant plan (yellow paper, shade, curl). Flattened by script: gray divided by its own heavy blur (lighting out), then a tone curve; the notes, legends and partition detail cut off. Clean line work came out, better than `sheet clean-scan` does on photos. Scale from the 15'-4" run of dims over the private office (about 42 px/ft), printed NTS (the photo skews it).
2. Cameras at the survey's icons, tags kept as oldTag, aimed by cone.
3. MDF at the survey's MDF box (private office), existing wall, owner network; patch panel bought by EDC.
4. Motion sensors: Plot has no QM11-W. Library I11 (QC11-W door sensor) copied and retyped, on a new Block WMS (alarm motion figure), at the two BATH rooms.

## Plot gaps and faults
Broken
1. A motion sensor on the MS Block always wants a wired zone: with a wireless Typical it still fails Issue ("No free zone ... add a BE32"), even beside a BP32. A new Block was the way around.
2. A retyped wireless sensor keeps the QC11-W drawing (Issue warns).

Missing
3. No Verkada QM11-W wireless motion Block or Typical.
4. Photo plans: no command to flatten lighting on a photo (this took a 10-line divide-by-blur). Worth adding to `sheet clean-scan` as a photo mode.
5. No way to cut a part of a picture plan (the notes and legends) inside Plot; done by hand in the image.

## Open (EDC's picks, logged, never asked)
- Scale (NTS, ~42 px/ft from one dim run), BP32 in the MDF (SOW: "customer's designated location").
- Location names from the plan's rooms.

## Fixed in Plot (Nov 14, PR #383, c5493024)
- Gaps 1 and 3: library I15 "Wireless Motion Sensor, Battery (Verkada QM11-W)". A motion sensor on I15, or with QM11-W in its Model, pairs with a VLink hub (BP32, BP42, WH52, BK22 on PoE) and wants no wired zone.
- Left: photo mode for sheet clean-scan (gap 5), cutting part of a picture plan.
- Gap 5 (Nov 14 later): `sheet clean-scan <job> <sheet> --photo on` divides each pixel by a blurred copy of the paper first, so shade and yellow highlighter go white and ink stays. Checked on PIK's plan.jpeg.
