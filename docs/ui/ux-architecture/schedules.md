# Schedules: cable, patching, enclosure, device (BOM), camera, door and access

**In short:** every schedule is a live view of the Devices, cables and closets, so a row can never drift from the plan. That part is right. The problem is that there are four ways a schedule reaches paper and three ways it is edited, depending on which schedule it is. Camera, Door and Patching edit in a grid and round-trip with Excel; Access, Cable and AV edit some white cells but only export; the Enclosure and Board schedules are not in the Schedules pane at all. One table model fixes this (`tables.md`).

## 1. What drives it today

| Schedule | Rows from | Edit in the grid | Excel | On paper |
|---|---|---|---|---|
| Camera (grid) | Camera Devices (`schedule.ts`) | Yes, most columns | Import and Export, clash dialog (`applyScheduleExcel`) | "Show as a table on this Sheet" (`sheetTable`), or the Camera Schedule set Sheet N01 |
| Door (grid) | Door Devices (`door-schedule.ts`) | Yes | Import and Export | A table on a Sheet you name (`schedule sheets door --sheet I02`) |
| Patching | IP Devices grouped by closet (`patching.ts`, `patching-groups.ts`) | Yes; switch and port cells move the cable run (model linking) | The job's Excel beside the PLT, written on save, applied with Survey's rules (`patching-sidecar.ts`, `patching apply`) | Patching Sheets PS1… in Section D, 21 rows a Sheet, tightened (`withPatchingSheets` in `model.ts`) |
| Access Control Point | Doors with panel terminations (`set-schedules/access.ts`) | White cells only (`SetCellEdit`) | Export only | Set Sheets in I |
| Cable | Every cable run (`set-schedules/cable.ts`) | White cells (tag, location) | Export only | Set Sheets in G, after the wall layouts |
| AV and Paging, LENS, Zones, Amplifiers, Stations, Clocks | Their Devices (`set-schedules/*.ts`) | White cells | Export only | Set Sheets in K |
| Device Count and BOM | Devices and gear (`set-schedules/bom.ts`) | No | Export only | Set Sheets in G |
| Enclosure Schedule | Gear per closet (`gear-model/enclosure-schedule.ts`) | No; not in the Schedules pane | None | G01 |
| Board and Power Supply | Panels (`panel-layout/schedules.ts`) | No; not in the Schedules pane | None | H01 |

The grid is Jspreadsheet CE (`src/sheet/schedule-grid.ts`): Excel keys, range select, fill handle, header sort, column hide (kept in this browser, not the job), Find, paste a block from Excel (`planGridPaste`). Every edit is a Plot action, one undo step, and the grid owns no value. A sync line says "Matches the plan." or what is out of step (`set-schedules/sync.ts`).

## 2. The four modes

| Mode | Today | Should be |
|---|---|---|
| **Automatic** | Works: rows build from the model; Sheets lay out and split by themselves. But a set schedule reaches paper only after "Put on Sheets", while risers, G, H and details appear by themselves. | One rule: a schedule the job needs appears in its Section on its own once its first row exists (a camera → N01), as risers do; "Take off the set" turns one off. |
| **From scratch** | No. Every schedule is a view of the model. A table Plot does not model (owner-furnished equipment, a door hardware set from the architect) has no home but Text boxes. | A **Custom table**: rows he types or pastes, stored on the Sheet, same component, same Excel round trip, printed with the same style. Not linked to Devices, and labelled so. |
| **Modify** | A white cell edits the model (good). A derived cell (Termination Location, Cable Type words) cannot be overridden. Column choice is screen-only; print columns and order are fixed. | Derived cells take an **override** with a "set by hand" mark and "Use Plot's value" (Revit refuses these; Isaiah needs them for field conditions). Print columns, order and sort per schedule saved in the job. |
| **AI-pointed** | `schedule list|show|sheets`, `patching apply`; cell edits only through `device set` or `act editScheduleField`. | `schedule set <job> cable --row C-1-01 --col Location --value "Corridor 104"`, `schedule import <job> camera --file x.xlsx|csv [--keep mine|excel]` and `schedule export` for every schedule, `page render N01`. |

## 3. Navigation and flow

- **Works:** pick a row, its Device is picked on the plan and the right panel follows; picking on the plan highlights the row (`linked` in `schedule-grid.ts`). Row menu: Show on plan, Delete.
- **Missing:** a row that reads several Devices (a cable to a closet, an access point with three parts) should offer each; a Cable row should offer "Show on riser" and "Show termination (H02)".
- **Missing:** a schedule Sheet on paper (N01, I01) does nothing on click or double-click (`sheet-I1-dbl.png`). It should open the schedule's grid with the clicked row picked.
- **Missing:** the grid card covers the plan; dock it (see `floor-plans.md`).
- **Edit once, shows everywhere:** works for Device facts. Not for derived words: a cable's description lives on the Cable Type, edited in the Typicals pane.

## 4. Tables

See `tables.md` for the shared rules. What differs today, schedule by schedule:

| Behaviour | Camera, Door | Patching | Access, Cable, AV… | BOM | Enclosure, Board |
|---|---|---|---|---|---|
| Opens in the grid | yes | yes | yes | yes | no |
| Typing | most cells | most cells | white cells | none | none |
| Paste from Excel | yes | yes | white cells | no | no |
| Excel import | button | job Excel + Apply | none | none | none |
| Button to paper | Put on sheet / Go to Sheets | Put on Sheets (Section D) | Put on Sheets / Go to Sheets | same | automatic |
| Splitting | `sheetTable` box | 21 rows a Sheet | page layout | page layout | page layout |

## 5. Gaps found while walking it

1. **Four placement models** (above). "Put on sheet", "Show as a table on this Sheet", "Put on Sheets" and "Go to Sheets" all appear, sometimes on one card.
2. **Two camera schedules**: the Camera grid and the Camera Schedule set Sheet (N01) have different columns and different paper; `schedule sheets` calls one `camera` and the other `camera-grid`.
3. **Enclosure and Board schedules** cannot be opened, exported or searched.
4. **Import only on three schedules.** A cable schedule from an engineer's Excel cannot come in.
5. **Column hide is per browser**, so the printed columns cannot be chosen and an agent cannot set them.
6. **Section D "Schedules"** shows as an empty heading when Patching is not on Sheets; Patching Sheets ids (PS1) do not follow the D01 pattern.

## Target for this page

- One `TableSpec` per schedule (`tables.md`); one recipe `schedule` keyed `schedule:<kind>:<n>` for every printed schedule, Patching and Enclosure included.
- The Schedules pane lists every table in the job, each with where it prints and its sync line.
- CLI: `schedule set|import|export`, `schedule columns <job> cable --print "Cable Tag,From,To,Length"`.
