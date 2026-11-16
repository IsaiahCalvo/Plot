# Job 169 Black Horse Pike Timber Creek (ClickUp 86ab4kr7z): HALF DONE, stopped Nov 15 on the wrap-up order

Done:
- orig/design.pdf (page 7 = EDC WilsonPro design, Rev A 2-20-2025) and orig/calc.xlsx (an OLDER design: 3x 1300, 7 domes, 10 reflectors; does not match the drawing).
- work/spots.json from /tmp script (copy in work/ needed): 37 domes (27 lower, 10 low-profile w/ reflector upstairs), 4 panels, 28 taps; label -> icon by assignment, tap if TAP box within 30 pt.
- work/make-specs.py builds m1..m8.json from Northern Valley's specs (nv-M*.json). Job "Black Horse Pike Timber Creek" has Typicals M1 4330 head (2 donors), M2 1300 head, M3 dome+tap, M4 dome end, M5 panel+tap, M6 panel end, M7 low-profile+tap, M8 low-profile end.
- Sheets: B01 Lower Level (lower.png, 1" = 40', gym taken as 150 ft, approximate), B02 Second Floor (second.png, 1" = 30', scale from B corridor match 1.45x), B03 Roof Plan aerial (NTS).

Left:
- block add BDA (figure equipment, --typical M1), ANT (repeater, M4), PAN (M6), category Cellular.
- 4 closets (WP-1 B corridor, WP-2 C corridor M2, WP-3 MDF, WP-4 D corridor), riser spots on B02 for WP-1 (page pt 1520,640) and WP-4 (1858,420).
- Place devices: page pt -> image px (lower: px=(x+7.248)/1294.25*1024, py=(y-305.37)/1045.26*827; second: px=(x-1246.9)/904.24*1024, py=(y-137.62)/723.21*819) -> Viewport = box + px*pointIn (sheet list). Zones: WP-1 ANT 1-15 + PAN 2,7; WP-2 16-19 + PAN-13; WP-3 20-29; WP-4 30-40.
- ic.sh, gap file 169, README, scorecard, memory. EDC discrepancies to note: legend 3 panels vs 4 drawn (PAN-13 in no zone list), WP-1 13 taps listed vs 11 drawn, "WilsonPro 1330" built as 1300, calculator is an older design.
