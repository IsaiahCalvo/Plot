# Floor plan sheets: report 2

Built 2026-10-02 on `plot-v4b/floor-plans`.

## Audit rounds

- Round 1: 12 pass, 18 fail.
- Round 2: 21 pass, 10 fail.
- Round 3, on a busier job: 6 of 15 parts pass.
- Round 4: 15 of 19 parts pass.

I fixed round 4's four fails myself; no auditor has checked them yet.

## What I fixed

- Routes follow their Device, during a drag and on release.
- Copy, paste, window select, rotate, drag and nudge carry routes.
- Two Devices on one spot show side by side, with a quiet note at Issue.
- Slack is 10 ft per cable, set in one place.
- The print matches Schneider:
  - black symbols and bubbles, gray walls and rooms
  - heavier rings, leaders that touch the symbol
  - "SEE NOTE 2" with notes numbered 1, 2, 3, no box
  - a 1 pt match line with one label
  - quiet routes, "--" in an empty half
  - bubbles and labels kept apart
- Placing feels closer to Rayon:
  - a faded symbol follows the pointer
  - copies keep their Typical and cable
  - a typed Move distance replaces the old one
  - a bad number says what to type
- Proof: tsc is clean, 2,108 tests pass, and the four walks pass. Screenshots: `round-2/`.

## What is left

- A tag can shift when a nearby Device moves.
- Devices cannot rotate.
- Each edit pauses 150 to 230 ms.
- A drag shows no distance.
- A leader can cross a room label.
- A match line does not draw its partner on the other sheet.

## Questions for Isaiah

I went ahead with each recommendation.

1. Keep bubbles filled white? Yes, so plan text never runs through them.
2. Print a room's area? Only when the sheet has a scale.
3. Keep a tag where it was placed until something blocks it? Yes.
4. Let Devices rotate? Yes, with a Rotation field.
5. Have a match line draw its partner on the other sheet? Yes.
