# Panel layouts and terminations (Section H)

**In short:** each access control panel (an ACP Device) gets its panel drawn: enclosure, lettered boards, supplies, terminal blocks, the Termination Schedule, the Power Budget and Typical Terminations, plus the Board and Power Supply Schedules on H01. Doors land on a panel by the door's Panel field or the nearest ACP. Since slice 11 (2026-10-04) he can pick a door's board and port, a supply's model, and hide or add a board; each pick sticks in the overrides store (`panel/…`) and the checker runs on the result. Double-clicking the page does nothing, and deleting a panel takes its H Sheet and any notes on it.

## 1. What drives it today

| Part | Comes from | Edited where |
|---|---|---|
| Which panels | ACP Devices (`panel-layout/build.ts`) | Place or delete an ACP on the plan |
| Family and boards | The ACP's Model field (AC42, AC41, LP1502, MonitorCast, LENS); blank lets Plot pick from the doors' typicals (`model-hint.ts`, `catalog.ts`) | Right panel on the ACP; `plot panel set --model` |
| Doors on each panel and their ports | Door's Panel field, else the nearest ACP (`panel-layout/doors.ts`, `terminals.ts`) | Door's right panel "Panel" and "Port"; `plot panel assign`, `plot panel port`, `device set --panel` |
| Supplies, power budget | Rules over door hardware draws (`budget.ts`) | Supply model in the ACP's right panel, `plot panel supply`; boards hidden or added, `plot panel board` (slice 11) |
| Panel Type grouping (A, B…) and pages | Panels with the same build share a type (`names.ts`, `pages.ts`, `panel-sheets.ts`) | Not editable |
| Tables (Board, Power Supply, Termination, Power Budget, Typical Terminations) | `panel-layout/schedules.ts`, `draw-tables.ts`, `draw-wiring.ts` | Termination Schedule editable in the docked grid (slice 11 leftover); the rest not editable |
| Panel findings (AUX overloaded, no port left, wrong board) | `panel-layout/check.ts` | Shown in Issue; `plot panel list`, `job issue` |

Generated. The ACP's Model is the one strong input.

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Works for Verkada and Mercury; LENS is names only, "to be confirmed". A fifth PIM on an AC42 warns. | Same; LENS once Isaiah sends a cabinet photo (panel report, question 3). |
| **From scratch** | Built (slice 18): Add Sheet, "A panel layout you draw yourself" (`hand-gear.ts`, `plot hand-gear new --kind panel`). | "A panel layout you draw yourself": a blank H Sheet with the **Equipment Stencil** (enclosures, boards, supplies, terminal blocks at real size) and the same tables filled from what he places and labels. Same idea as the hand wall layout. |
| **Modify** | Model and door assignment only. Hand Shapes survive while the page keeps its number. | **Panel overrides** keyed `panel/<acpId>/…`: a door's port (`door/<deviceId>: { board: "B", port: "Reader 2" }`), a supply's model, a board hidden or added, a box offset inside the enclosure. The Termination Schedule and the door's "Lands on" read the overridden port, so the plan, the H Sheet and the Access schedule agree. The checker runs on the overridden build and says when his choice breaks a rule ("Reader 2 on board B already has CR-1-03"). |
| **AI-pointed** | Good for reading: `panel list|show` give boards, supplies, doors and findings. Writes: `panel set --model`, `panel assign`. | `panel port <job> CR-1-02 --board B --port "Reader 2"`, `panel supply <job> ACP-1-01 LPS1 --model AL600ULACM`, `page render H02`. |

## 3. Navigation and flow

- **Works:** a door's right panel shows "Lands on ACP-1-01, Reader 2, …". The ACP's right panel shows Model and its type Sheet.
- **Missing:** double-click a board or a door's row on H02 should pick that Device (Ref) and open its card; "Show on plan" from there. Today a double-click does nothing (`sheet-H2-dbl.png`).
- **Missing:** "Lands on ACP-1-01, Reader 2" in a door's panel should be a link to H02 with the port highlighted.
- **Missing:** from the ACP on G02's wall, "Show panel layout". The wall box and the panel layout are the same ACP.

## 4. Tables

Five tables, all printed paper. The Termination Schedule is the one he would most want to edit (which door on which port). Since 2026-10-06 it opens in the docked grid from the Schedules pane (`tables/termination.ts`), every panel's doors under its tag: Position and Port take typing as the panel's port overrides (same checks and words as the door's Port field), Door renames the door, the rest is gray with the reason on hover; Excel export and import match rows by Door. The other four stay read-only.

## 5. Gaps found while walking it

1. **Deleting an ACP deletes its H Sheet and the notes on it, silently.** CLI walk: a Text box on H03, then `device delete ACP-1-02`; the reply listed `removed: ["Device ACP-1-02", "Sheet H03"]`.
2. **Double-click does nothing on H Sheets**, while G Sheets open the closet card and L Sheets open the Typical. Three generated sections, three behaviours.
3. **No port choice.** The installer often has a reason a door goes on Reader 3 (the existing wiring); Plot cannot record it.
4. **Mercury terminal names and draws are from memory** (`check` in `catalog.ts`); LENS lands no devices yet.
5. **Right panel shows "Duplicate sheet"**, which refuses on H Sheets.

## Target for this page

- Recipes `boardSchedule` (`boardSchedule:<n>`) and `panelType` keyed by the type's signature (`panelType:<letter>` today; the letter changes when types merge, so key by the build's hash and keep the letter as a label).
- Overrides under `panel/<acpId>/…` as above; the checker reads the overridden build.
- Hand layer anchored to the panel type key; a deleted panel with hand work keeps its page Detached and warns.
- CLI: `panel port|supply`, generic `page show|render|lock|detach`.
