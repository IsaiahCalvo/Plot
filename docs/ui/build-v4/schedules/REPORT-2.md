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

## Questions for Isaiah

1. ANSI B or Arch D for schedules? I recommend Arch D for now.
2. Should Unlock on FA follow each door? I recommend yes.
3. Should Camera add Surface, Ceiling and Wall Type? I recommend yes.
4. Should I keep Camera's lens columns and the IP column? I recommend keeping both.
5. Should cable tags pad the floor (C-01-01)? I recommend yes.
6. Should parts with no maker print TBD? I recommend yes.
7. Should amplifiers be equipment in a closet? I recommend yes.
8. Should the gray header fill stay? I recommend yes.
