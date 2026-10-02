# Schedules: report 2

## Audit rounds

Six rounds, each by a new auditor that rendered Plot and Schneider's pages at 400 dpi. Reports are in `audit/`.

| Round | Must fix | Should fix |
|---|---|---|
| 1 | 7 | 16 |
| 2 | 5 | 8 |
| 3 | 0 | 6 |
| 4 | 0 | 2 |
| 5 | 0 | 2 |
| 6 | 0 | 0, **pass** |

Twelve items are left for you to decide.

## What I fixed

- **Access:** door names now read D-1-01. Device List uses SE-011's codes, such as CR(T1),DC(T1). There are new Access Control Board and Device Power columns. Terminations name the board port, input and lock output from Section H, one per line.
- **Camera:** Fixed and Mini-Dome Camera, Indoor, Recessed.
- **AV:** new Termination Board and Port columns.
- **Print:** the title is now small, headers and codes are centered, and merged cells sit in the middle. The "−" sign no longer prints as "?".
- **Rooms:** a Zone you draw now fills a blank Location.

## What is left (the old list)

- **Lengths and routes:** cable runs read them off the drawn pathways. The BOM adds up the feet for each cable.
- **Panels and closets:** Termination Location is the closet, such as MDF (1-10). The panel comes from the cable you landed, the Panel field, the door's closet, then the floor. The BOM lists the head end.
- **Typing:** the Access, Cable and AV schedules take typing in their white cells, with one undo step. The BOM stays read-only.
- **No panel:** a door with no panel is out of step.

Proof: type check clean, 161 test files pass, and `scripts/schedules-walk.mjs` passes 13 of 13 at 1440 and 390 wide.

## Still open

- Amplifiers have no record, so AV says "Amplifier".
- Some library parts lack a maker.
- Wire colors, lock fail-safe or fail-secure, and switch ports are not in the model.

## Questions for Isaiah

1. ANSI B or Arch D for schedules? I recommend Arch D for now.
2. Should Unlock on FA follow each door? I recommend yes.
3. Should Camera add Surface, Ceiling and Wall Type? I recommend yes.
4. Should I keep Camera's lens columns and the IP column? I recommend keeping both.
5. Should cable tags pad the floor (C-01-01)? I recommend yes.
6. Should parts with no maker print TBD? I recommend yes.
7. Should amplifiers be equipment in a closet? I recommend yes.
8. Should the gray header fill stay? I recommend yes.
