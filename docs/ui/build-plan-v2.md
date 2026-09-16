# Plot version 2 desk rebuild — build plan

Four builders work at the same time, in four git worktrees, on four branches. Then one integrator
merges them. This plan exists so those four merges are boring: no two builders own the same file.

- The contract is `docs/ui/design-spec-v2.md`. Section numbers below are its sections; item numbers
  are its 44-item acceptance checklist (§12).
- The evidence of what is wrong today is `docs/ui/audit-2026-09-16/AUDIT.md`, 91 findings.
- The borrowed mechanics are `docs/research/survey-draw-and-scroll.md`.
- Vocabulary is `CONTEXT.md`. Capital-letter nouns in this document are that vocabulary.

The foundation refactor is already on `main`. It moved code so that ownership can be exclusive; it
changed no pixels and no behaviour. Builders start from it.

## The four workstreams

| | Workstream | The one sentence |
|---|---|---|
| **W1** | Chrome | Build the frame: title bar, tool bar, Stencil rail, contextual rail, status strip, and the phone layout. |
| **W2** | Desk | Make the desk a drafting desk: graphite, paper shadow, overlay scrollbars, a real zoom control, pan, and a camera that stays put. |
| **W3** | Drawing | Make editing feel like Survey: drag out a Shape, grab a handle, marquee, erase, and one Ctrl+Z per gesture. |
| **W4** | Title block | Make in-place editing move nothing at all. Acceptance is a pixel diff. |

## Ownership map

Exclusive. If a builder needs a change in someone else's file, he asks the integrator; he does not
edit it.

| Workstream | Owns, exclusively |
|---|---|
| **W1 Chrome** | `src/shell/layout.ts`, `src/shell/legacy-chrome.ts` (deletes it), `src/shell/title-bar.ts`, `src/shell/tool-bar.ts`, `src/shell/stencil-rail.ts`, `src/shell/context-rail.ts`, `src/shell/status-strip.ts`, `src/shell/phone-bar.ts`, and any other new `src/shell/*.ts`; `src/sheet/chrome-ui.ts`, `src/sheet/layers-panel.ts`, `src/sheet/stencil.ts`, `src/sheet/schedule*.ts`, `src/dialogs/**`; `src/styles/chrome.css`; `test/chrome.test.ts`, `test/shell.test.ts` |
| **W2 Desk** | `src/sheet/desk.ts`, `src/sheet/camera.ts`, `src/sheet/scrollbars.ts` (new), `src/sheet/desk-underlay.ts` (new, if he splits the Underlay out of `desk-tools.ts` — coordinate first), `src/sheet/calibrate-ui.ts`, `src/sheet/calibrate-form.ts`; `src/styles/desk.css`; `test/camera.test.ts`, `test/scrollbars.test.ts` |
| **W3 Drawing** | `src/sheet/desk-tools.ts`, `src/sheet/draw-ui.ts`, `src/sheet/select-ui.ts`, `src/sheet/handles.ts` (new), `src/sheet/hit.ts` (new), `src/document/shapes.ts`, `src/document/select.ts`, `src/document/drawing-geometry.ts` (new); `src/styles/draw.css`; `test/shapes.test.ts`, `test/select.test.ts`, `test/handles.test.ts`, `test/draw-gestures.test.ts` |
| **W4 Title block** | `src/sheet/title-block.ts`, `src/sheet/title-block-layout.ts`, `src/sheet/title-block-camera.ts`, `src/sheet/title-block-fields.ts` (new); `src/styles/title-block.css`; `test/title-block.test.ts`, `test/title-block-pixels.test.ts` |
| **Integrator** | `src/main.ts`, `src/document/model.ts`, `src/document/history.ts`, `src/document/files.ts`, `src/server/**`, `src/shell/contracts.ts`, `src/shell/store.ts`, `src/styles/app.css`, `src/styles/tokens.css`, `src/styles/base.css`, `src/styles/responsive.css`, `index.html`, `scripts/**`, `package.json` |

**Read, never edit.** Everyone reads `src/shell/contracts.ts`, `src/shell/store.ts`,
`src/document/history.ts`, `src/document/model.ts`, `src/styles/tokens.css`, and every doc named
above. Nobody edits them. A missing contract is a note to the integrator, added to
`docs/ui/integration-notes.md` in the builder's own branch, not a local invention.

**`src/main.ts` is frozen for all four builders.** This is the rule that makes the merges boring.
`main.ts` is 3,000 lines and every builder would otherwise touch it. It now paints through one call,
`renderAppFrameHtml` in W1's `src/shell/frame.ts`, and binds through one call, `bindDesk` in W2's
`src/sheet/desk.ts`. If a builder needs a new callback out of `main.ts`, he writes the signature into
`docs/ui/integration-notes.md` on his own branch and stubs his side. The integrator wires it.

## What the foundation already did

Four commits on `main`, no visual change, all tests green:

1. **The stylesheet became six.** `src/styles/tokens.css` holds §9's tokens, generated from
   `DESIGN.md`. `app.css` imports, in cascade order: `tokens`, `base`, `chrome`, `desk`, `draw`,
   `title-block`, `responsive`. Rules were moved, not rewritten. Version 1's own `--ink`, `--accent`,
   `--accent-hover` and `--desk` were renamed `--legacy-*` so the version 2 names could take the
   short ones; a builder restyling his surface deletes `--legacy-*` uses as he goes.
2. **`src/document/history.ts`** is the undo spine. See "Shared contracts".
3. **The desk file split four ways.** `desk.ts` keeps camera, scroll, zoom, pan and the desk region.
   `desk-tools.ts` took the pointer gestures. `calibrate-ui.ts` and `calibrate-form.ts` took the
   Drawing Scale flow. `src/shell/legacy-chrome.ts` took version 1's tool pill and bottom strip.
4. **The frame exists.** `src/shell/layout.ts` names six regions —
   `title-bar`, `tool-bar`, `left-rail`, `desk`, `right-rail`, `status-strip` — and
   `src/shell/frame.ts` decides what goes in each. Regions are `display: contents` today, so the
   flattened DOM order is byte-for-byte version 1's and no pixel moved.
5. **`src/sheet/title-block-camera.ts`** is a one-function file W4 owns: it returns `"fit-strip"`
   today and `"hold"` when W4 flips it, and the desk obeys. W4 never edits `desk.ts`.

## Shared contracts

All in `src/shell/contracts.ts` and `src/shell/store.ts`, both integrator-owned. A `Store<T>` is
state one side owns and the others watch: `get`, `set`, `onChange`. A `Slot<T>` is behaviour one side
implements and the others call: `provide`, `peek`, `require`. Neither imports the other's module, so
neither has to edit it.

| Name | Kind | Who fills it | Who reads it |
|---|---|---|---|
| `activeTool` | `Store<DeskTool>` | W3 | W1 tool bar, W1 status strip |
| `armTool` | `Slot<(tool) => void>` | W3 | W1 tool bar, W1 phone Tools drawer |
| `deskFocus`, `MODE_WORD` | `Store<DeskFocus>` | W2 and W4 | W1 status strip |
| `selection` | `Store<PlotSelection \| null>` | W3 | W1 right rail |
| `selectItems` | `Slot<(items) => void>` | W3 | W1 right rail |
| `camera` | `Store<CameraReading>` | W2 | W1 zoom readout, W3 screen-px maths, W4 pixel diff |
| `cameraApi` | `Slot<CameraApi>` | W2 | W1 zoom control, W1 rails and drawers, W3 reveal |
| `ZOOM_CHOICES`, `ZOOM_MIN`, `ZOOM_MAX`, `ZOOM_STEP` | constants | — | W1, W2 |
| `saveState`, `SAVE_WORD` | `Store<SaveState>` | integrator | W1 title bar |
| `statusFacts` | `Store<StatusFacts>` | W2 cursor and scale, W3 snap, W4 overflow | W1 status strip |
| `showScrollbars` | `Slot<() => void>` | W2 | W1, W3 — anything that moves the desk |
| `REGIONS`, `RegionName`, `regionElement`, `renderFrameHtml` | `src/shell/layout.ts` | W1 | everyone reads |
| `BREAKPOINTS`, `breakpointFor`, `applyBreakpointClasses` | `src/shell/layout.ts` | W1 | W2 for the desk's width |
| `documentHistory` (`canUndo`, `canRedo`, `undoLabel`, `redoLabel`, `depth`, `onChange`) | `src/main.ts` exports it, built by `createHistory` | integrator | W1 buttons, W3 gestures |
| `createHistory`, `applyWithHistory`, `applyBatchWithHistory`, `HISTORY_LIMIT`, `CheckpointPolicy`, `historyLabel`, `isUndoKeyEvent`, `isRedoKeyEvent`, `isTextEntryTarget` | `src/document/history.ts` | integrator | W1 buttons, W3 gestures |
| `titleBlockCameraPolicy` | `src/sheet/title-block-camera.ts` | W4 | W2 reads it |
| CSS custom properties | `src/styles/tokens.css` | integrator | everyone uses, nobody adds |

**The undo contract, in one paragraph.** `createHistory` holds up to `HISTORY_LIMIT` (50) whole
`PlotDocument` snapshots. Every action already funnels through `applyTracked` in `main.ts`, which
asks `historyLabel(action)` for a name: a name means a checkpoint, `null` means the action is not
undoable (a selection change, a view change, an IO result). During a live drag a builder passes
`checkpointPolicy: "skip"`, and at gesture end `"normal"`, which is how one resize drag of any length
is one `Ctrl+Z` (item 30). `Ctrl+Z`, `Ctrl+Shift+Z` and `Ctrl+Y` are already bound globally and are
already ignored while a text field has focus. W1 binds its two buttons to `documentHistory.canUndo()`,
`canRedo()`, `undoLabel()`, `redoLabel()` and `onChange()`; W1 does not invent a second stack.

**Token names are closed.** Adding a custom property to `tokens.css` is an integrator change, not a
builder change. If a builder needs a value that is not there, he uses the nearest token and writes
the gap into `docs/ui/integration-notes.md`.

---

## W1 — Chrome

Branch `v2/chrome`, worktree `C:\Users\icalvo\Projects\Plot-w1-chrome`.

Build the frame the product has never had: a title bar with the project name, sheet tabs, save state
and the one `Issue` button; a tool bar where every tool is visible; a left Stencil rail; a right rail
with Selection, Layers, Notes and Schedules; and a status strip that states facts. Then make it hold
at 1280, 1024, 768, and 390.

**Owns.** `src/shell/*.ts` except `contracts.ts`, `store.ts` and `title-block-camera.ts` — including
`frame.ts`, `layout.ts` and `legacy-chrome.ts`, which he deletes when the real regions exist.
`src/sheet/chrome-ui.ts`, `src/sheet/layers-panel.ts`, `src/sheet/stencil.ts`, the schedule dock
files, the dialog files. `src/styles/chrome.css`. `test/chrome.test.ts`, `test/shell.test.ts`.

**Reads, never edits.** `src/main.ts`, `src/sheet/desk.ts`, `src/sheet/desk-tools.ts`,
`src/sheet/title-block.ts`, `src/document/**`, `src/styles/tokens.css`, `desk.css`, `draw.css`,
`title-block.css`.

**Spec.** §1, §2.1–§2.8, §3 (the whole feature map's version 2 addresses), §4.1–§4.3 for the tool
bar's own presentation, §8's two buttons, §9 in full, §10 empty and disabled states, §11 for
`F7`/`F8`/`F9` and the tool letters' visible hints.

**Acceptance items.** 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 23, 24, 30, 38, 39, 40, 41, 42,
43, 44. Item 14 belongs to W2 and item 37's `--warn` line is W4's text in W1's strip: W1 renders
whatever `statusFacts.warning` holds.

**AUDIT findings closed.** CH-1 through CH-28 (all of them), ST-3, ST-4. The P0s in that range are
CH-1 (the `More` menu of unrelated verbs), CH-2 (twelve draw tools behind a menu), CH-3 (no Layers
affordance), CH-4 (no Notes affordance).

**Tests.** Extend `test/chrome.test.ts` to assert the measured region heights and widths of item 2 at
1440 and the three narrower bands; add a test that no accessible name in the chrome is `More` (item
4); add a test that counts computed `--accent` backgrounds per surface (item 6); add a `banned CSS`
test for `gradient`, `backdrop-filter` and `border-radius > 6px` (items 7, 8). Extend
`test/shell.test.ts` for the region contents once they exist. A Playwright pass for items 10–13 in
`scripts/` that measures at 1440, 1280, 1024, 768 and 390.

**Done when.** Items 1–13, 15, 23, 24, 30, 38–44 pass at both 1440 × 900 and 390 × 844;
`legacy-chrome.ts` is deleted; no toast exists anywhere in the product; `npm test`, `npm run build`,
`npm run test:walk` and `npm run test:audit` are green; and he has clicked through the whole product
himself at both widths, including two PLTs in one job folder, a rename, and a refresh.

---

## W2 — Desk

Branch `v2/desk`, worktree `C:\Users\icalvo\Projects\Plot-w2-desk`.

Make the desk read as a drafting desk and give zoom a control. Survey's overlay scrollbars, a real
zoom model, pan by space-drag, middle mouse and two fingers, an overscroll margin, and a camera that
does not move when focus changes.

**Owns.** `src/sheet/desk.ts`, `src/sheet/camera.ts`, a new `src/sheet/scrollbars.ts`,
`src/sheet/calibrate-ui.ts`, `src/sheet/calibrate-form.ts`. `src/styles/desk.css`.
`test/camera.test.ts` and a new `test/scrollbars.test.ts`.

**Reads, never edits.** `src/main.ts`, `src/shell/**`, `src/sheet/desk-tools.ts`,
`src/sheet/title-block*.ts`, `chrome.css`, `draw.css`, `title-block.css`.

**Spec.** §2.6, §7.1–§7.5 in full, §2.9 for the reveal rule, §6.2's camera freeze from the desk's
side, §9.1's graphite and paper-shadow values.

**Acceptance items.** 14, 16, 17, 18, 19, 20, 21, 22. Item 32's two scroll assertions are W4's test
but W2's implementation — the switch is already in `title-block-camera.ts`.

**AUDIT findings closed.** SC-1 through SC-10, ST-7, ST-8. SC-1 (no zoom control anywhere) is the P0.

**Provides.** `cameraApi` and `camera` in `contracts.ts`, plus `showScrollbars`. Fills
`statusFacts.cursor` and `statusFacts.scaleLabel`. W1's zoom readout and W3's screen-pixel maths both
depend on these being live, so they land in W2's first commit, not his last.

**Tests.** `test/camera.test.ts` for the zoom ladder, the wheel-anchor maths of item 22 and the
overscroll arithmetic of item 21. A new `test/scrollbars.test.ts` for thumb length, the 36px floor,
the 6px inset and the fade timing of items 16–18 as pure functions, so they do not need a browser.
A Playwright pass that asserts `.desk` paints no native bar and that a click at a faded thumb's last
position reaches the paper (item 19).

**Done when.** Items 14, 16–22 pass at both widths; a Sheet opens at Fit sheet on a 390px viewport
with margin on all four sides; wheel scrolls and `Ctrl`+wheel zooms about the cursor to within 2px;
tests, build, walk and audit green; and he has panned, zoomed and scrolled the app himself on both
widths, including a Sheet with an Underlay and a Patching Sheet.

---

## W3 — Drawing

Branch `v2/drawing`, worktree `C:\Users\icalvo\Projects\Plot-w3-drawing`.

Make editing feel like Survey. Drag out a Shape and see a dashed preview. Grab a handle sized in
screen pixels. Hit a hairline at 10% zoom. Marquee with Shift and Alt. Erase and trim with a cursor
ring. And one gesture is one `Ctrl+Z`. Keep Plot's snapping and its 15° Shift.

**Owns.** `src/sheet/desk-tools.ts`, `src/sheet/draw-ui.ts`, `src/sheet/select-ui.ts`, new
`src/sheet/handles.ts` and `src/sheet/hit.ts`, `src/document/shapes.ts`, `src/document/select.ts`.
`src/styles/draw.css`. `test/shapes.test.ts`, `test/select.test.ts`, and new
`test/handles.test.ts`, `test/draw-gestures.test.ts`.

**Reads, never edits.** `src/main.ts`, `src/document/history.ts`, `src/document/model.ts`,
`src/shell/**`, `src/sheet/desk.ts`, `chrome.css`, `desk.css`, `title-block.css`.

**Spec.** §4 in full (tool model, the twelve tools, arming and shortcuts), §5 in full (previews,
handles per kind, hit tolerance, arrowheads, marquee, erase and trim), §8's granularity rule, §11's
tool letters and nudge steps.

**Acceptance items.** 25, 26, 27, 28, 29, 31 is W4's; W3 owns 25–29 and shares 30 with W1 — W3 makes
one gesture one checkpoint, W1 draws the two buttons.

**AUDIT findings closed.** SH-1 through SH-25. The P0s are SH-1 (no undo or redo anywhere), SH-2 and
SH-3. Note SH-1's spine already exists on `main`; W3's job is the `"skip"`/`"normal"` policy at the
gesture boundaries so a drag is one step, not forty.

**Provides.** `activeTool`, `armTool`, `selection`, `selectItems`, and `statusFacts.snapOn`.

**Tests.** Pure-function tests for hit tolerance in screen px at 4%, 100% and 800% zoom; handle sets
per Shape kind against §5.3; the arrowhead rule `max(8px, 3 × stroke)` with its shaft inset; the
too-short-gesture no-op; marquee union and subtract. A Playwright pass for item 27 — a drag that
leaves the viewport and releases outside still commits and leaves no preview node.

**Done when.** Items 25–30 pass at both widths; a single click with Line armed does nothing at all
and leaves Line armed; every draw tool still works through the existing walk's 108 steps; tests,
build, walk and audit green; and he has drawn, selected, resized, rotated, erased, trimmed and
undone by hand on both widths.

---

## W4 — Title block

Branch `v2/title-block`, worktree `C:\Users\icalvo\Projects\Plot-w4-title-block`.

Make entering edit mode move nothing. Not the camera, not a glyph. Double-click in; double-click
outside, click outside, `Esc` or `Enter` out. No reformatting, no ellipsis, per-field type preserved.
Acceptance is a pixel diff, so this is the smallest workstream and the strictest.

**Owns.** `src/sheet/title-block.ts`, `src/sheet/title-block-layout.ts`,
`src/sheet/title-block-camera.ts`, a new `src/sheet/title-block-fields.ts`.
`src/styles/title-block.css`. `test/title-block.test.ts` and a new `test/title-block-pixels.test.ts`.

**Reads, never edits.** everything else, in particular `src/sheet/desk.ts` — the camera switch he
needs is already his own file.

**Spec.** §6 in full, especially §6.2's camera freeze and §6.4's exit set, plus §6.5's overflow
warning and the acceptance recipe A, B, C at the end of §6.

**Acceptance items.** 31, 32, 33, 34, 35, 36, 37.

**AUDIT findings closed.** TB-1 through TB-18. The P0s are TB-1 (you cannot double-click out), TB-2
(the camera flies to the strip), TB-4, TB-5, TB-6. TB-3 (the refit on exit) is the same switch.

**Provides.** `deskFocus` transitions for Title block mode, and `statusFacts.warning` when a field
overflows its printed box.

**Tests.** `test/title-block.test.ts` keeps the geometry assertions. A new
`test/title-block-pixels.test.ts` runs the §6 recipe under Playwright: screenshot the strip's box in
view mode, enter edit mode, diff — fewer than 0.5% differing pixels, the strip's own box differing by
0px, `camera.zoom` and both scroll offsets differing by exactly 0; then `Esc` and diff at 0 pixels.

**Done when.** Items 31–37 pass at both widths; `titleBlockCameraPolicy()` returns `"hold"`; every
exit route works and the mode word in the status strip changes on each; a 65-character Systems
Description renders every character in both states; tests, build, walk and audit green; and he has
typed into every field by hand on both widths and confirmed the printed PDF is unchanged.

---

## Coverage: every item and every P0/P1 has an owner

**All 44 acceptance items.**

| Owner | Items |
|---|---|
| W1 Chrome | 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 23, 24, 38, 39, 40, 41, 42, 43, 44 |
| W2 Desk | 14, 16, 17, 18, 19, 20, 21, 22 |
| W3 Drawing | 25, 26, 27, 28, 29 |
| W4 Title block | 31, 32, 33, 34, 35, 36, 37 |
| W1 + W3 together | 30 — W3 makes one gesture one checkpoint, W1 draws the buttons |

That is 23 + 8 + 5 + 7 + 1 = 44.

**All 13 P0 findings.**

| Owner | P0s |
|---|---|
| W1 | CH-1, CH-2, CH-3, CH-4 |
| W2 | SC-1 |
| W3 | SH-1, SH-2, SH-3 |
| W4 | TB-1, TB-2, TB-4, TB-5, TB-6 |

**All 41 P1 findings.**

| Owner | P1s |
|---|---|
| W1 | CH-5 … CH-16, ST-3, ST-4 |
| W2 | SC-2 … SC-8 |
| W3 | SH-4 … SH-14 |
| W4 | TB-3, TB-7 … TB-12 |
| Integrator | ST-1 (reload lands on the wrong Sheet), ST-2 (the reload that reported zero surviving Shapes) — both are session and file persistence in `main.ts` and `src/document/files.ts`, which no builder owns |

P2 and P3 findings follow the same prefix rule: `CH` to W1, `SC` to W2, `SH` to W3, `TB` to W4, `ST`
to W1 except ST-1 and ST-2. They are not gates; a builder closes the ones his slice touches.

---

## Integration

**Order.** W4, then W2, then W3, then W1.

1. **W4 first.** It is the smallest diff and it touches four files nobody else owns. Merging it first
   proves the branch mechanics on a cheap case, and its pixel-diff test becomes a tripwire the other
   three run against.
2. **W2 second.** The camera and `cameraApi` are what W1's zoom control and W3's screen-pixel maths
   both bind to. Landing the provider before the consumers means the consumers never merge against a
   missing slot.
3. **W3 third.** It consumes `camera` and provides `activeTool`, `armTool` and `selection`.
4. **W1 last.** It is the largest diff and the only consumer of everything else. It also deletes
   `legacy-chrome.ts`, and that deletion should happen once, at the end, when the real regions exist.

**Each merge.** `git merge --no-ff v2/<name>` into `main`. Expected conflicts: none in source, because
ownership is exclusive. Real conflicts to expect are `package-lock.json` if a builder added a dev
dependency, and `docs/ui/integration-notes.md` where all four append. Resolve notes by keeping every
line.

**After each merge the integrator runs, in this order:**

```
npx tsc --noEmit
npm test
npm run build
npm run test:walk      # 108 steps, 0 failures
npm run test:audit
```

Then he opens the app himself on a temp jobs root and a spare port — not 5173 — and repeats the
merged workstream's own definition of done at 1440 × 900 and 390 × 844. A screenshot of the happy path
is not the pass.

**The audit loop.** After all four are in, re-run the audit that produced
`docs/ui/audit-2026-09-16/AUDIT.md` against the rebuilt app and write it to
`docs/ui/audit-<date>/AUDIT.md`. Every P0 and P1 in the table above must be either absent or
explicitly re-triaged with evidence. Then score all 44 acceptance items at both widths and record the
result in §14 of `docs/ui/design-spec-v2.md`. An item is a pass only if it is measured, not judged by
eye.

**Wiring the integrator still owes.** The foundation defines the contracts and publishes four of them
(`activeTool`, `deskFocus`, `selection`, `saveState`). It does not yet publish `camera`,
`statusFacts` or `showScrollbars`, because their providers are W2's and W3's first commits. During
merge the integrator connects `main.ts` to whatever `docs/ui/integration-notes.md` collected, and
`main.ts` stays his file throughout.

---

## Open questions for Isaiah

Three places where the spec asks for something the current model cannot express. Each needs a decision
before the workstream that owns it can finish; none blocks starting.

1. **The status strip wants a cursor readout in feet and inches, and the model has no
   pointer-in-sheet-space concept outside the Viewport.** §2.7 and item 5 imply the strip always shows
   a position. Today a Shape's coordinates are paper inches, and only a calibrated Underlay knows what
   a real-world foot is. On an uncalibrated Sheet the strip has nothing true to say. Recommendation:
   show paper inches when there is no Drawing Scale and real-world feet and inches when there is, and
   label which one it is. W2 needs the answer.
2. **Save state has only two values in the code and three in the spec.** §2.2 wants
   `Saved` / `Saving…` / `Unsaved`. Plot writes the PLT on every action through a promise chain, so
   there is no dirty period a person could see, and `Unsaved` would only ever mean "the last write
   failed". Recommendation: keep the three words but define `Unsaved` as a failed or pending write and
   let it stay on screen until a write succeeds, which also gives ST-2 somewhere to surface. The
   integrator needs the answer.
3. **The Patching Schedule generates Sheets, and the acceptance checklist counts regions on a
   Sheet.** Items 2, 3 and 14 measure the desk against the paper. A generated Patching Sheet uses a
   different box (`fitBox({ x: 0.28, y: 0.22, w: 11.2, h: 7.1 })` in `desk.ts`) and its own table
   renderer, and §12 does not say whether those Sheets are in scope for the measurements.
   Recommendation: score items 2, 3 and 14 on an ordinary Sheet and add one extra item, "a generated
   Patching Sheet opens at Fit sheet with the table fully inside the desk rect", rather than bending
   the existing items. W2 and the integrator need the answer.

