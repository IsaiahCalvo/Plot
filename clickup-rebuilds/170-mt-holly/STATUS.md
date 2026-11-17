# Job 170 Mt Holly Schools (ClickUp 86adbfff3, KAL-699): DONE Nov 17

- Job: /mnt/project-files/clickup-rebuilds/jobs/Mt Holly Schools/ (29 Pages, 55 Devices: 46 doors, 9 controllers; 6 closets; 3 buildings). Gap file: ../gaps/170-mt-holly.md. README entry added.
- Originals: /mnt/project-files/clickup-rebuilds/170-mt-holly/originals/ (design.pdf, 3 pages, one school each; brainerd-, folwell-, holbein-calc.xlsx).
- Rebuild: `work/build.sh <scratch dir with orig/design.pdf>` into an empty jobs root (about 4 minutes on the network mount), then `ic.sh [out dir]` to issue and render each page.
- work/: read_doors.py (Rdr labels and EDC's colour squares per door), extract.py (aerials and closet photos), pt.py (page points to Sheet inches), spots.py (door, controller and closet rows), build-job.py (closets, spots, Devices), notes.py (EDC's callouts as plan notes with markers).
- Hand fixes in build.sh are marked HAND; each is a gap. Open: door names across buildings, takeover cables, false length check, wet relay on exit doors, homing over panel room, Sure-Fi, cover of several sites, termination tables, takeover REX power.
