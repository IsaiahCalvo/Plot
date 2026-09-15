# 06: Notes and Markers

**What to build:** A movable, resizable Notes frame lives on the Sheet. The list owns the number. Markers (triangle plus number, optional puff) live in the Viewport. One Note can own many Markers. Selecting a Note highlights its Markers, and the other way around. That puff is not the Cloud tool.

**Blocked by:** 02 Arch D Sheet and title block on the desk.

**Status:** ready-for-agent

- [ ] Notes are `Note:` plus a numbered list, no banner, wrapping text.
- [ ] The Notes frame moves and resizes on the Sheet and does not pan with the Underlay.
- [ ] Changing a Note number in the list updates every Marker that points at it.
- [ ] Retargeting one Marker does not rename the list.
- [ ] Selecting a Note highlights its Markers, and the other way around.
- [ ] Nudging the Underlay does not move the Notes frame.

**Parent:** KAL-458. Contract: `docs/spec/plot-v1.md`. Glossary: `CONTEXT.md`.
