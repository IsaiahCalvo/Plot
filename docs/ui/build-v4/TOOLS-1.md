# Tools 1: paint per tool, Tool sets, cable max run, curved pathways

Built 2026-10-02 on `claude/gallant-brahmagupta-12ilw6`. Studies it follows: `takeoff-study.md` and `survey-walkthu-study.md` (planning scratchpad).

## What you get

1. **Each drawing tool keeps its own paint** (Survey's per-tool paint memory).
   - Arm Line, make it red and 0.030 in. Rectangle still draws navy. Line comes back red, even after a reload or in another job.
   - The right panel's **Next shape** shows the armed tool's paint: a color row (Navy, Black, Red, Blue and a color picker), Stroke and Dash. Text box and Callout also keep their Background.
   - Before this, Next shape always showed the default and the color could not be set at all.
2. **Tool sets** (Walkthu's favorite tools, Bluebeam's Tool Chest in small).
   - A saved tool is a drawing tool plus its full paint ("Line · Red", "Cloud · Blue dashed").
   - **Save Line to this set** under Next shape saves the armed tool. Click a saved tool to draw with it. The x removes it.
   - Up to 8 sets, 12 tools each: new (its name is ready to type), duplicate, rename, move up or down, delete. Delete asks once ("Delete My tools copy" or "Keep it").
   - A blank name is refused: "Type a name for the Tool set. It keeps the name Site walk." The last set can't be deleted. The same tool and paint twice is refused.
   - The section shows under Next shape while a drawing tool is armed, and at the foot of the panel when nothing is picked.
   - On the phone, the Tools drawer lists the active set's tools; one tap arms the tool and closes the drawer.
3. **Cable max run.**
   - A Cable Type may carry `maxRunFt`. With none, Ethernet (CAT 5e, 6, 6A) stops at **295 ft**: the 328 ft (100 m) channel less up to 33 ft of patch cords (the 90 m permanent link). Other cables have no limit unless you type one; no maker spec gave a clear one for the others.
   - The Cable Types table (Typicals pane) has a new **ft** field: blank follows the cable (the hint shows 295 or "None"), a number sets it, 0 means no limit.
   - On a plan with a scale, each served Device's cable feet (route plus 10 ft slack, as the Schedules already count) is checked against its tightest cable.
   - Past the limit, the route turns red from the point where the cable runs out to the closet end, with a dot at that point. Hover it: "C-1-03 runs 511 ft. CAT 6 stops at 295 ft, so it is 216 ft over."
   - The Pathway panel's Devices rows show "511 ft · 216 ft over" in red, with the sentence under them. The Device's Cable run section says the same.
   - Issue lists it under Sheets with Show me, and `plot check` lists it in its notes.
   - No scale, no length, no warning: the panel keeps saying "Set the plan's scale to get cable lengths."
4. **Curved pathways and Lock to 45°** (Takeoff).
   - The Pathway command bar has **Line, Arc, Freehand** beside the kinds.
   - Arc is AutoCAD's PLINE Arc: after a point, click a point the arc passes through, then its end. Arcs and straight runs mix in one route.
   - Freehand: drag the route. Plot fits it with Schneider's curve (Takeoff's `fitCurve`, ported to `src/document/fit-curve.ts`), so the hand's wobble goes, then lays it down as close points. Length, Device links, drags, Schedules and the PDF all read those points, so nothing else changed.
   - A curved route shows grips only at its ends and real corners, not at every laid-down point.
   - **Lock to 45°** in the Snap menu: a segment within 5° of a diagonal locks to it, as square lines already do. Shift still steps by 15°. It is kept with your tool settings.

## Where it lives

- Settings: `src/document/tool-settings.ts` (paint, sets, `polarLock`, parse that drops bad records), `src/document/tool-sets.ts` (pure set steps), `src/sheet/tool-settings-client.ts`.
- Saved through the local API as `plot-tool-settings.json` in the jobs root (`GET/POST /api/tool-settings`, `src/node/local-api.ts`), and in browser storage on the demo and test site (`src/demo/demo-api.ts`). Never in the .plt.
- Panel: `src/shell/tool-paint-panel.ts`, `src/shell/tool-sets-panel.ts`, `src/shell/tool-sets-bind.ts`, `src/styles/tool-sets.css`. Icons added from Lucide: bookmark-plus, pencil, arrow-up, arrow-down.
- Max run: `src/document/max-run.ts`, `cable-types.ts` (`maxRunFt`), `pathway-layer.ts`, `pathway-panel.ts`, `issue-checks.ts`, `typicals-pane.ts`.
- Curves: `src/document/fit-curve.ts`, `src/document/pathway-curves.ts`, `draw-ui.ts` (arc clicks, freehand stream), `pathway-command.ts` (the toggle).

## .plt

Old jobs open unchanged. The only new job field is the optional `maxRunFt` on a Cable Type, written only when you type one. Curved routes are ordinary points.

## Looked at in the app

`node scripts/tools-walk.mjs <dev server> docs/ui/build-v4/tools-1` on the demo office (throwaway jobs root), 1440 wide and a 390 phone. Screenshots are in `docs/ui/build-v4/tools-1/`.

38 of 38 checks pass:

- **Paint**: Line set to red 0.030 in; Rectangle keeps navy; Line comes back red; a new Line draws red; still red after a reload.
- **Tool sets**: two tools saved ("Line · Red", "Cloud · Blue dashed"); the same one again is refused; a new set opens with its name ready; renamed "Site walk"; a blank name is refused and the set keeps its name; switching sets shows their tools; a saved Cloud draws blue and dashed; sets and the active one survive a reload; duplicate, move up, delete the active set (its neighbor becomes active), and the last set's Delete is off.
- **Phone (390)**: the Tools drawer shows the active set's tools inside the screen; a tap arms the tool and closes the drawer; no side scroll.
- **Max run**: Cable Types hints 295 for A1 and None for E2, refuses "far", saves 500, blank goes back to following the cable. A zigzag home run makes C-1-03 511 ft: red past the limit, hover says "216 ft over", the panel and Issue say it. With the scale removed: no red, no warning, the panel asks for a scale.
- **Lock to 45°**: on, a near-diagonal Line lands at 45.00°; off, the same press stays at 46.4°; the choice is kept.
- **Curves**: an arc pathway lies on its circle (38 points within 0.02 in); a shaky freehand half circle comes out within 0.03 in of true; in Viewport mode with the plan zoomed, a freehand route lands within 0.003 in of where it was drawn.

Not flagged on purpose: WAP-1-03 runs 400 ft on the same route, but it has no cable set (its Block has no Typical), so Plot can't know its limit.

Also checked: the built test site (`npm run site:build`, served from `dist-site/`) saves tool settings in the browser and reads them back after a reload, with no page errors.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: after merging the branch's newer work, 194 files passed, 3 skipped (env-gated); 2336 tests passed, 3 skipped, 0 failed. New: `tool-paint`, `tool-sets`, `max-run`, `polar-lock`, `pathway-curves`.
- `npm run test:walk`: 97 steps, 0 failures (desktop and phone, throwaway jobs root), before and after the merge. The tools walk: 38 of 38 after the merge too.
- `npm run site:build`: builds (34 files, 11.6 MB).

## Left for later

- Area pathways and stored endpoint joins between routes (Takeoff T2, T7).
- A max run for reader, RS-485 or speaker cable needs a number from the maker; type it on the Cable Types table.
- The PDF prints routes as before; the red over-limit mark is a screen warning only.
