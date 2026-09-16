# W4 — Title block, in place, moving nothing

Branch `v2/title-block`. Isaiah's complaint: "when I double-click in the title
block, things get reformatted and that's just ugly. Nothing should be getting
reformatted. I should be able to double-click out of it as well."

## The mechanism

The text that is already painted becomes the text he edits. Entering the mode adds
two attributes — `contenteditable="plaintext-only"` and `tabindex` — to the same
`[data-field]` elements the strip prints. Nothing is created, hidden, re-parented
or re-typed, so every field keeps its own font, size, weight, box, alignment,
rotation and colour because it is the same element it was a moment ago.

`src/sheet/title-block-fields.ts` is one delegated controller on `document`: entry,
caret placement, Tab order, the four exits, paste, and the overflow sentence.
`desk.ts` and `main.ts` are not W4's files, so it reaches them the way they already
allow — the value inputs `bindDesk` binds (the "commit bridge"), and the `Escape`
handler `main.ts` puts on `window`. Both are written up in
`docs/ui/integration-requests/w4.md`.

## Measured after (`measure-titleblock-after.json`)

| | 1440x900 | 390x844 |
| --- | --- | --- |
| Fields measured | 34 | 34 |
| Fields whose box or computed type changed | **0** | **0** |
| `--desk-zoom` on entry and exit | unchanged | unchanged |
| `scrollLeft` / `scrollTop` on entry and exit | unchanged | unchanged |
| Strip pixels changed on entry | 310 of 72,891 (0.43%) | 302 of 69,339 (0.44%) |
| Of those, outside the field he is typing in | **0** | **0** |
| Strip pixels changed by in-and-out with no typing | **0** | **0** |

The 34 boxes are identical to 0.01px, and the computed `font-family`, `font-size`,
`font-weight`, `line-height`, `letter-spacing`, `text-align`, `padding`, `border`,
`background-color`, `overflow`, `text-overflow`, `white-space`, `overflow-wrap`,
`word-break`, `color`, `transform`, `visibility` and `will-change` all match. The
only pixels that change anywhere in the strip are the accent underline on the one
field holding the caret.

## Two findings that cost more than the styling did

**The camera.** `titleBlockCameraPolicy()` returned `"fit-strip"`, so the desk
refit on the way in and again on the way out (AUDIT TB-2, TB-3). It returns
`"hold"`.

**Chrome re-rasterizes the strip.** Making the painted text editable was the easy
half. The hard half: Chrome hands the focused editing host its own compositing
layer and then repaints the rest of the strip *without subpixel antialiasing*. At
Fit sheet that changed 4,015 pixels — the revision rules and the neighbouring
values visibly greyed the instant he double-clicked, even though every box stayed
exactly put. Two measurements found it:

- one 1px transparent input added inside the strip changed 3,515 pixels; the same
  input on the paper changed none,
- focusing one field with everything else held still changed 4,015.

So both states now rasterize the same way: every field is promoted up front
(`will-change: transform` in `title-block.css`, unconditional — under `.is-editing`
it would itself be a difference), and the commit bridge is lifted out of the strip
on entry. The price is that field text is grey-antialiased at all times rather than
subpixel-antialiased. That is a fixed appearance, not something a double-click does
to him; deleting the one line trades it back. Entering the mode went 4,015 → 310.

## Acceptance items

| Item | State |
| --- | --- |
| 31 — every field's box and computed type identical | pass, 34/34, both widths |
| 32 — camera, zoom and both scroll offsets unchanged | pass, exactly 0 |
| 33 — pixel diff under 0.5%, zero outside the active field, 0 on the round trip | pass, 0.43% / 0.44% |
| 34 — nothing clips, ellipsises or fills a field | pass |
| 35 — double-click outside, click outside, `Esc`, `Enter` all leave | pass, all four |
| 35 — a Viewport double-click leaves and enters Viewport mode in one gesture | pass at 1440; at 390 it leaves only |
| 36 — Tab and Shift+Tab walk the printed reading order and wrap | pass |
| 37 — a 65-character Systems Description keeps every character | pass, both states |

`titleBlockCameraPolicy()` returns `"hold"`. The affordance is §6.2's underline
rather than a ring: a full ring around the longest field is 1,037 pixels on its
own, over the 0.5% budget by itself.

## Not done

At 390 a double-click inside the Viewport leaves the title block but does not go
on to enter Viewport mode, so §6.3's one-gesture row is half kept at phone width.
This side no longer swallows that event and the rule holds at 1440; leaving
re-lays the desk out under the pointer, so by the time the `dblclick` arrives the
point is no longer over the Viewport and `desk.ts` — W2's file — has nothing to act
on. The test asserts the phone half explicitly rather than passing quietly, and it
is request 3 in `docs/ui/integration-requests/w4.md`.

## Worth his eye

A 65-character Systems Description does not fit its cell at 19.5pt, so it spills
over the labels beneath it. That is §6.5's rule working as written — the box does
not grow, the type does not shrink, every character stays visible, and the status
strip says how many lines will clip when issued — and it looks exactly the same in
view as in edit, so a double-click does not cause it. If he would rather it not
spill on screen, that is a spec decision, not a bug in this workstream.

## Gates

`npx tsc --noEmit` clean · `npm test` 217 passed in 20 files · `npm run build` ok ·
`npm run test:walk` 108 steps, 0 failures · `npm run test:audit` clean ·
`test/title-block-pixels.test.ts` 14 passed, both with `PLOT_AUDIT_URL` and
booting its own Vite.

Impeccable's deterministic checks on `title-block.css`: no `!important`, no vendor
prefixes, no transitions, one `z-index`, the affordance uses `--accent` and
`--desk-zoom` rather than literals. Three literal colours remain — `#111` ink,
`#fff` paper, `#c41212` for FOR RECORD — which are the prototype's print inks,
carried over unchanged and deliberately not theme tokens.

## Screenshots

`strip-01-view-*` / `strip-02-edit-*` are the strip alone, view then edit;
`strip-03-diff-*` is the mask of what changed; `strip-04-typed-*` is after typing;
`strip-05-after-dblclick-out-*` is after double-clicking outside.
`desk-01-view-*` / `desk-02-edit-*` are the whole desk. `-desktop` is 1440x900 and
`-phone` is 390x844.
