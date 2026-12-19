# Wall layouts, rack elevations and the Enclosure Schedule (Section G)

**In short:** Section G builds itself, one closet a Sheet: the wall with every box at real size, the rack beside it, the key, the current table and the terminations, plus the Enclosure Schedule on G01. He can change four things per closet (wall new or existing, who furnishes the network gear, rack size, switch maker). He cannot change one box: swap a UPS, drop a PDU, move a panel on the plywood, or add a box Plot does not know. And deleting a closet deletes its G Sheet with any notes he drew on it, with no warning.

## 1. What drives it today

| Part | Comes from | Edited where |
|---|---|---|
| Which closets get a page | Model closets, or closets found from the ACPs and switches on the plan (`wall-fields/closets.ts`) | Closets pane; `plot closet add` |
| The gear on each wall and in each rack | Rules over the closet's Devices and cables (`gear-model/rules.ts`, `wall-fields/gear.ts`, `rack-fill.ts`): Verkada controllers by door count, Altronix supplies per 8 locks, patch panels and switches from the drops, smallest rack that fits | Not editable per item |
| Per-closet choices | `closetSettings` (`wall-fields/closets.ts`): wall new or existing, network by EDC or others, rack auto/6/12/18/existing, switch maker | Closet card: double-click a column on a G Sheet (`src/sheet/closet-card.ts`); `plot closet wall --wall --network --switches` (rack only through `act setClosetSetting`) |
| Box sizes, maker, model, amps | Catalog (`wall-fields/catalog.ts`, NetBox-seeded) | Not editable |
| Layout on the page | `wall-fields/layout.ts`, `draw-wall.ts`, `draw-rack.ts` | Not editable |
| Enclosure Schedule (G01) | `gear-model/enclosure-schedule.ts` | Not editable |
| Hand Shapes and Notes | On the G Sheet | Bottom dock tools |

Generated. "Existing conditions, field verify" prints when the wall is marked existing (wall decision 1). No empty box and no note to ourselves print with it (Nov 9, look pass 2): the survey reminder is in the Issue box.

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Works and is the strength: a door added on the plan adds its supply, its controller port and its amps on G02 in the same step. | Same. |
| **From scratch** | Built (slice 18): Add Sheet, "A wall layout you draw yourself" (`hand-gear.ts`, `plot hand-gear`). | "A wall layout you draw yourself": a blank G Sheet with the **Equipment Stencil** (the catalog's boxes at real size, plywood, trough) and the same key and current table, filled from what he places. Same parts list, hand placement. |
| **Modify** | Four closet choices. Hand Shapes survive while the page keeps its number. | **Gear overrides** keyed by the box's stable slot (`wall/<closetId>/<slot>`, slot = role + index, like `lockSupply#1`): swap model, mark by others, hide, move on the wall (offset), and **add** a box from the catalog. Each shows a "set by hand" dot and "Use Plot's choice". The parts list, current table and Enclosure Schedule read the overridden gear, so one edit shows on all three. |
| **AI-pointed** | `closet wall`, `closet list` (contents, wall, network). No command lists the gear Plot chose. | `plot gear list <job> [<closet>]` (each box: slot, maker, model, size, amps, by whom, why chosen), `plot gear set <job> MDF lockSupply#1 --model AL600ULACM --by others`, `gear add|hide|reset`, and `page render G02`. |

## 3. Navigation and flow

- **Works:** double-click a closet's column on a G Sheet opens its card (`data-open-closet`, `w2` walk `sheet-G2-dbl.png`). The card says "Floor 1. 27 Devices home here." and holds the four choices.
- **Works (Oct 20, Visio's rules):** a click on a box picks what it holds, never the Viewport frame. A box on the plywood drags: the box and its conduit nipples move under the pointer, snapped to 2 in and stopped at the plywood's edge; Shift holds one axis, Esc puts it back, arrows nudge 2 in and Shift+arrow one screen pixel. The drop is the box's offset override, one undo step (`src/sheet/wall-box-drag.ts`). Rack gear stays in its rack unit. On a layout he draws himself the same moves hold, and a double-click, F2 or a typed letter edits a box's tag where it sits (`hand-gear-desk.ts`, `hand-gear-text.ts`). Walks: `scripts/visio-wall-walk.mjs`, `scripts/visio-hand-walk.mjs`.
- **Missing:** a box on the wall should be pickable. Picking ACP-1-01's box should pick the ACP Device (same Ref), show its card in the right panel, and offer "Show on plan" and "Show panel layout (H02)". Wall decision 11 says a panel on the plan *is* the box on the wall; the UI should behave that way.
- **Missing:** from a closet card, "Show riser", "Show wall layout", "Show patching rows".
- Plan bubbles already say "See G02" for head-end gear (Schneider fidelity round 2). That printed cross-reference should also be a desk link.

## 4. Tables

Four printed tables per closet page (key, current, terminations, rack power) and the Enclosure Schedule. All are read-only paper today. Under the target they come from one gear list per closet, which the shared table component shows in the right panel as an editable "Equipment" table (model, by whom, qty), with the same edit rules as schedules. The paper tables stay read-only renderings of it.

## 5. Gaps found while walking it

1. **Deleting a closet deletes its G Sheet and the notes on it, silently.** CLI walk: a Text box "HAND NOTE ON G06" was drawn, then `closet delete "IDF 3"`; the reply listed `removed: ["Sheet G06", …]` and the note was gone. Undo brings it back, but nothing warned.
2. **No per-box override** (above). Isaiah's renovation case (an existing rack he only partly knows) needs "this box is by others", "this one is already there".
3. **Rack size has no command** (`closet wall` lacks `--rack`; only `act setClosetSetting`).
4. **G numbering interleaves with schedules** (see `sheet-index.md`).
5. **Right panel on G02** shows Project and Sheet groups and "Duplicate sheet", which refuses ("You can duplicate a plan Sheet, not a schedule or detail Sheet"). The button should not be there.
6. Schneider-fidelity lows: G01 a short table on a whole sheet (left on purpose).

## Target for this page

- Recipe `wallLayout` keyed `wall:<closetId>`; recipe `enclosureSchedule` keyed `enclosureSchedule:<n>`.
- Overrides: `closetSettings` migrates into the override store under `wall/<closetId>/settings`; per-box overrides under `wall/<closetId>/<slot>`.
- Hand layer anchored to `wall:<closetId>` so a note follows its closet; a closet deleted with hand work on its page **keeps the page Detached** and warns: "IDF 3 is gone. Its wall layout G06 has your notes, so Plot kept it as a plain Sheet."
- CLI: `gear list|set|add|hide|reset`, `closet wall --rack`.
