# Job 169 Black Horse Pike Timber Creek (ClickUp 86ab4kr7z): DONE Nov 17

Started Nov 15; that container (job, Typicals, pictures, spots.json) was lost, so Nov 17 rebuilt it all from the originals and finished the list.

- Job: /mnt/project-files/clickup-rebuilds/jobs/Black Horse Pike Timber Creek/ (16 Pages, 45 Devices). Gap file: ../gaps/169-black-horse-pike.md. README entry added.
- Originals: /mnt/project-files/clickup-rebuilds/169-black-horse-pike/originals/design.pdf (page 7 = EDC WilsonPro design, Rev A 2-20-2025) and calc.xlsx (an older design; not used for counts).
- Rebuild: `work/build.sh <scratch dir with orig/design.pdf>` into an empty jobs root, then `ic.sh [out dir]` to issue and render each page.
- work/: extract.py (plan pictures), bh_spots.py (antenna and tap spots; spots.json is its output), build-typicals.sh with rewire-103.py and make-specs.py (Typicals M1-M8 from library M7 through jobs 103 and 106), spots.py (page point to Sheet inches, zones), build-job.py (closets, riser spots, Devices), donors.py (B03 donor spots for `plot device part`, closet roof spots, RA word).
- Done from the old "Left" list: Blocks BDA (M1), ANT (M4), PAN (M6), LPA (M8), category Cellular; closets MDF (WP-3), IDF B Corridor (WP-1), IDF C Corridor (WP-2, M2), IDF D Corridor (WP-4); riser spots on B02 for WP-1 and WP-4; every Device at EDC's spot in its zone; Sheets B01-B03; ic.sh; gap file with EDC's discrepancies; README.
- Open in Plot: see the gap file (tap THRU rows doubled, trunk ignores runs, head-end rows, "No voltage" on taps, legend names, riser and wall layouts, Ω prints "?").
