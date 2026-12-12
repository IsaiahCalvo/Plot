# Risers: decisions

Agreed with Isaiah on 2026-09-30, from `docs/reference/schneider/study/risers.md`.

1. A job with more than one Closet gets a riser in Section C. A one-closet job skips it.
2. The riser is generated from the Devices, not drawn. He can move labels and add Shapes on top; regenerating keeps his additions.
3. Closet is its own thing on the Project: name, floor, room number, contents. The riser, Patching Schedule, wall fields and rack elevations hang off it.
4. **Home closet, three levels, most specific wins:**
   - Floor rule: each floor points at a Closet (e.g. floor 1 goes to the MDF on floor 4). With no rule, the nearest Closet on or below the floor.
   - Group override: pick any set of Devices (a selection, a Zone, a Series on a floor) and send them to another Closet in one step (e.g. the cellar cameras on floor 1 go to the cellar closet).
   - Device override: one Device (e.g. camera C-1-20) goes to its own Closet.
   An override shows as an override, and one action clears it back to the rule.
5. Each kind of Device has a default cable, overridable per Device. The Typical's cable wins over the kind's default.
6. Device groups on the riser show a tag range ("C-4-01 thru C-4-04") with gaps listed.
7. Network (IP) devices on the left, access control on the right, on every Plot riser.
8. One combined riser for all systems; a filter can hide a system.
9. The system diagram (Schneider's SEC-D01: a network bar with product boxes) is not generated. Plot ships a starter sheet he arranges by hand.
10. The Patching Schedule groups rows by Closet, with a header row per Closet.
11. Paper: industry standard. Arch D (24x36) full-size for the whole set, as today; half-size prints are 11x17 (Schneider's ANSI B). One paper size per set.
