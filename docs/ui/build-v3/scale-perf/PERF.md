# Scale pass: 500 Devices, 60 Sheets

Big Hospital (500 Devices on B01 over the Demo PDF, 60 Sheets), built by
`scripts/perf/make-scale-jobs.ts`. Walk: `scripts/perf/scale-walk.mjs`, median
of 3 runs, headless Chromium at 1440×900 (phone 390×844 touch, 2x). "Before"
is `a0bead1` served from a clean export, "after" is this branch, same jobs and
same harness (`before.json`, `after.json`).

"Work" is main-thread time from an input event to the end of its frame task
(handlers, style, layout, paint, commit), from a capture listener plus a
posted message. Headless Chromium paints in software and the machine was
shared, so the absolute numbers are several times a desk GPU's; compare
before with after.

| Case | Measure | Before | After |
|---|---|---:|---:|
| Drag 490 picked Devices, 30 moves | main-thread work a frame, p50 (ms) | 119.9 | 15.9 |
|  | main-thread work a frame, p95 (ms) | 164.9 | 32.6 |
|  | frames over 33 ms | 66 | 35 |
|  | longest task (ms) | 511 | 144 |
| Release the drag (writes the move) | pointer up to painted (ms) | 578 | 206 |
| Ctrl+wheel, 20 notches, 500 Devices | work a notch, p50 (ms) | 148.5 | 20.7 |
|  | work a notch, p95 (ms) | 185.7 | 47 |
|  | frames over 33 ms | 55 | 29 |
| Phone pinch, 500 Devices | work a pinch step, p50 (ms) | 88.2 | 19.4 |
|  | work a pinch step, p95 (ms) | 195.1 | 42.6 |
|  | long tasks | 32 | 2 |
| Ctrl+wheel, 40 notches, Demo PDF plan | frames over 33 ms | 118 | 46 |
|  | work a notch, p50 (ms) | 17.2 | 11.2 |
| Ctrl+A, 490 Devices | key to painted (ms) | 676 | 178 |
| Ctrl+Z of the 490-Device move | key to painted (ms) | 591 | 193 |
| Ctrl+Shift+Z | key to painted (ms) | 648 | 208 |
| Open Big Hospital | load to desk (ms) | 1998 | 2235 |

What is left in a frame (traces): about 6 to 8 ms of compositor commit and
3 to 5 ms of layerize that the Demo's 12 Devices pay too, so a software
baseline, not Plot's code. Undo and select all still restyle every picked
Device once (about 2,500 elements, 40 to 100 ms in software).

## What changed

- The Device layer is patched mark by mark (`src/sheet/device-layer.ts`); a
  pick flips a class, a move writes left and top. Left panel lists are slots,
  so a pick, a move or an undo is a patch, not a full repaint.
- A drag moves one composited wrapper (`device-drag.ts`).
- Wheel and pinch zoom only rescale; glyph floors, tags and handles rebuild
  once the gesture rests (`desk.ts`, 140 ms).
- Tags are laid out from the camera, not 500 box reads (`device-tags.ts`),
  and their variables sit on the tag, not the mark.
- `body:has(.sc-grid-sink:focus)` restyled every picked Device on any DOM
  change; it is a root class now. Custom properties on the desk and frame are
  written only when they change.
- The PDF Underlay bakes its Faded tone into its pixels instead of a CSS
  filter; after a zoom rests, the plan on screen is redrawn at its zoom step
  (`underlay-detail.ts`), the last four steps kept.
- Schedule card counts, the dock fit, the minimap and the status strip no
  longer run on every frame.

UI walk: `scripts/perf/scale-ui-walk.mjs`, 29 of 29 checks (`ui-walk.txt`).
