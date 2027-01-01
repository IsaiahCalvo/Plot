# Schedules: report 2

## Audit rounds

Six rounds, each a new auditor at 400 dpi. Reports: `audit/`.

Must fix by round: 7, 5, 0, 0, 0, 0. Should fix: 16, 8, 6, 2, 2, 0. Round 6 **passes**.

Twelve items are left for you to decide.

## What I fixed

- **Access:** D-1-01 names, SE-011's Device List codes, Board and Device Power columns, and terminations from Section H, one per line.
- **Camera:** Fixed and Mini-Dome Camera, Indoor, Recessed.
- **AV:** new Termination Board and Port columns.
- **Print:** small title, centered headers and codes, merged cells in the middle; "−" no longer prints as "?".
- **Rooms:** a Zone you draw now fills a blank Location.

## What is left (the old list)

- **Lengths and routes:** read off the drawn pathways; the BOM adds the feet.
- **Panels and closets:** Termination Location is the closet, MDF (1-10). The panel comes from the landed cable, the Panel field, the door's closet, then the floor. The BOM lists the head end.
- **Typing:** white cells in Access, Cable and AV take typing, one undo step each. The BOM stays read-only.
- **No panel:** a door with no panel is out of step.

Proof: type check clean, all tests pass, `scripts/schedules-walk.mjs` 13 of 13 at 1440 and 390 wide.

## Still open

- Amplifiers have no record, so AV says "Amplifier".
- Some library parts lack a maker.
- Wire colors, lock fail-safe or secure, and switch ports are not in the model.

## Isaiah's answers (2026-10-02: all eight as recommended)

- Arch D stays; lens and IP columns stay; cable tags keep the padded floor; the gray header stays.
- **Unlock on FA** is set per door in the Access schedule; blank follows the Typical.
- **Camera** adds Surface, Ceiling Type and Wall Type, typed or read off the mount.
- **BOM** says TBD for a part with no maker or part number.
- **Amplifiers** are closet equipment; a speaker line names it (AMP-1).

## Questions left

1. Should a camera's Ceiling Type default to Acoustical when its mount is recessed? I recommend leaving it blank until typed.
2. Should a speaker line land on a numbered amplifier zone once amplifiers have zones? I recommend yes.
