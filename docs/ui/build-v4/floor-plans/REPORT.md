# Floor plan sheets: report

Built 2026-10-02 on `plot-v4/floor-plans`.

## What I built

- **Bubbles set the Schneider way.** A bubble touches its Device when there is room. Otherwise it moves one ring out and draws a leader back to the Device. It may cross a wall, but it never covers another bubble, Device, leader or route. Before this, bubbles in a busy corridor landed in the wrong room or outside the building with no leader.
- **Leaders print.** The PDF now prints the leader lines the screen showed.
- **Drag a tag.** Press a bubble and drag it. The Device stays put and a leader follows. Right-click gives **Put tag back**. Undo works, and Esc cancels a drag.
- **Bubbles keep clear** of a camera's view cone, of the architect's room names, and of a home run's arrow.
- **Cable pathways:** Home run, Conduit, J-hooks and Cable tray. Click a Device while drawing to link it. The Camera and Door Schedules get **Cable length** and **Pathway** columns, and the PDF prints the routes.
- **Match lines.** The line reads `MATCH LINE — SEE B02` and stays upright. Click the label to open B02.
- **Door and room numbers**, on screen and in print. A Device's Location becomes "Office 104".
- **Speed.** 500 bubbles lay out in 67 ms; it used to take 540.

## Proof

- `npx tsc --noEmit` is clean.
- Vitest: 1,903 pass, none fail. Five browser-test files cannot start here because this machine lacks the browser they ask for.
- Three walks each pass every check, on desktop and on a phone:
  - `scripts/floor-plans-walk.mjs`: 14 checks
  - `pathways-walk.mjs`: 30 checks
  - `match-lines-walk.mjs`: 30 checks
- Screenshots:
  - `walk-door-1440.png`
  - `walk-tag-dragged-1440.png`
  - `walk-cone-turned-1440.png`
  - `pathways/desk-1440-pdf-b01-detail.png`
  - `match-lines/desk-1440-issued-b01-label.png`
- Edge cases I checked:
  - a 240 ft K-12 corridor (`scripts/floor-plans-job.ts`) with four devices at each door and two cameras on one spot
  - a plan turned 90°
  - a plan drawn at 1/4" and placed at 3/16"

## What is left

- When you move a Device, its route point does not follow. The length still uses the Device's real spot.
- Copy, paste, window select and rotate skip pathways.
- Two Devices on the same spot get two bubbles but show one symbol.
- Device symbols print in blue. Schneider prints them in black.

## Questions for you

1. Should a route point follow its Device when you move it? I recommend yes.
2. Is 10 ft of slack per cable right? I recommend 10 ft, set in one place.
3. Should the PDF print Device symbols in black like Schneider? I recommend black for issued sets.
4. Should Plot warn when two Devices sit on one spot? I recommend a quiet checker note, not a pop-up.
