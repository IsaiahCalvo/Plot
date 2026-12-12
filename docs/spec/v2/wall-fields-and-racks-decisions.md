# Wall fields, racks and panel layouts: decisions

Agreed with Isaiah on 2026-10-01, from `docs/reference/schneider/study/wall-fields-and-racks.md`.

1. **When they exist.** Rack elevations and wall layouts are drawn when EDC installs or coordinates the rack or the wall. On renovations and upgrades EDC often has no information about an existing rack or closet. Then Plot does not invent an elevation: the sheet shows the closet as "Existing conditions — field verify" with only EDC's own equipment listed (and its size and power), so the installer knows what has to fit. If there is no wall space, a panel can be placed in another room or above the ceiling; the wall layout follows the Device's real location.
   **Panel layouts** (inside an enclosure) are wanted: Verkada is simple; i-PRO builds and EDC's LENS (Lockdown Emergency Notification System, EDC's own product) are more involved.
   **Later (Linear):** photograph or panorama of an existing wall → recognize the panels on it → generate a look-alike wall field to scale → place EDC's panel where it fits.
   **Built (KAL-499, 2026-11-15):** a photo on the closet card of an existing wall, traced by hand: two points a known distance apart set the scale (a plywood sheet, a door), a box marks the wall EDC may use, and a box over each panel already there. The existing-conditions page draws the wall to scale with that gear hatched (E), places EDC's boxes 2 in clear of it and names any that do not fit (`wall-fields/wall-photo.ts`, `draw-existing.ts`, `sheet/wall-photo-trace.ts`, `plot closet photo`). Finding the panels on its own (a segmentation model) and panoramas are not built.
2. Schneider's letters: G for wall layouts and racks, H for panel layouts.
3. Four to six wall layouts or racks side by side per Arch D sheet.
4. Real sizes stored; printed scale "None" with dimensions, as Schneider.
5. Each rack item (rack, switch, UPS, PDU, patch panel) is either **by others** or **by EDC**; by EDC carries maker and model.
6. Filling a rack from the Patching Schedule defaults to 24-port patch panels around 48-port switches, with per-job port counts.
7. Equipment list seeded from NetBox's free library, plus EDC's usual parts (LifeSafety, Altronix, AMAG, Lenel, Belden, Chatsworth).
8. One wall layout per room, generated; typicals later if the set gets long.
9. Every wall layout carries the current (amps) table, summed from the parts.
10. Rack faces as plain labeled bars, as Schneider's security sheets; product pictures optional.
11. A panel placed on the floor plan is the same Device on the wall layout, riser and schedules.
12. Enlarged closet plans (1/2" = 1'-0") as a second, zoomed Viewport on the architect plan.
