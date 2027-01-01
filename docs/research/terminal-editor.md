# Terminal editor: how others do it, and what Plot does

Isaiah wants adding, deleting, renaming and moving a device's terminals, and landing a cable's conductors on them, to be easy. His two cases: turn the Wiegand reader into an OSDP reader (no OSDP part in the library), and give a REX motion sensor power from L2's red and black. Surveyed 2026-10-01. Licences: KiCad and WireViz are GPL, so behaviour only; draw.io core is Apache-2.0; React Flow and Rete.js are MIT.

## KiCad symbol editor (GPL: behaviour only)

- **Pin table** (Symbol Editor, "Pin Table" button): a grid, one row per pin. Columns: number, name, electrical type, graphic style, orientation, length, position. Add row, delete row, edit a cell; the symbol on the canvas redraws on every change. Rows can be grouped by name ("Group by name") to show pins that share a name, such as several GND pins.
- **On the canvas**: click a pin and drag it (or press M) to move it along the body. Double-click opens its properties. Pin names and numbers move with it.
- **What is kept**: a pin's identity is its number, not its name; renaming a pin never breaks a wire in the schematic. Two pins may share a name.
- **Taken**: the pin table as the main surface; every edit redraws the symbol; drag along the body to reorder; two terminals may print the same words.

## draw.io "Edit connection points" (Apache-2.0 core)

- Select a shape, Arrange > Edit connection points (newer builds: right-click "Edit Connection Points"). A dialog shows the shape with its points as small crosses; click to add one, select and Delete to remove, drag to move. The points are stored in the shape's style as `points=[[x,y,perimeter],...]` fractions of the box.
- Edges attached to a deleted point fall back to floating connections; draw.io does not ask.
- **Taken**: a live picture of the one shape being edited, with handles on it. **Not taken**: silently floating a wire whose point was deleted; Plot asks and offers to unland.

## WireViz (GPL: behaviour only)

- A connector lists `pins`, `pinlabels` and optional `pincolors`; `hide_disconnected_pins` leaves unused pins off the drawing. A cable lists `wirecount` and `colors` (IEC codes or names). `connections` maps them in order: connector X1 pins [1, 2] to cable W1 wires [1, 2] to connector X2 pins [3, 4].
- A wire that is not in any connection is drawn loose; WireViz does not warn.
- **Taken**: the data model is the same as Plot's typical generator already had: a part's terminals, a cable's conductors by colour, and each conductor landing on a part terminal (types.ts `Conductor.to`). Plot adds a `spare` flag so "cut in the box on purpose" (SE-011's L2 red and black) is told apart from "not landed yet", which is a warning.

## React Flow handles and Rete.js ports (MIT)

- React Flow: a node renders `<Handle type id position>`; a connection is made by dragging from one handle and dropping on another, with `isValidConnection` to refuse a bad drop. Adding or removing handles at run time needs `useUpdateNodeInternals`; edges to a removed handle are left dangling unless the app removes them.
- Rete.js: a node has input and output ports keyed by name; `removeInput` does not remove its connections, the editor has to.
- **Taken**: drag a wire end and drop it on a terminal to land it; a drop anywhere else does nothing. Removing a terminal deals with its wires in the same step (unland), never leaves a dangling one.

## What Plot does

- **Where**: Typicals panel, open a Typical, Wiring, "Edit terminals" on a part. A wide dialog: the terminal table and the conductors on the left, the live picture on the right. Stacked on a phone.
- **Terminal table (KiCad's pin table)**: one row per terminal: grip, pin, name, kind (screw, spring, plain), lead colour, delete. Under each name, the wires landed on it. Add terminal, delete (asks first when a wire is on it, and offers "Delete and unland"), rename, drag the grip to reorder.
- **Conductors (WireViz's connections)**: one row per conductor of each cable on the part: cable, colour, and a "Lands on" dropdown listing every terminal of every device in the Typical, plus "Spare, cut in the box" and "Not landed". Add and delete conductors.
- **Live picture**: drawn by the typical generator itself (`drawDevice`), so it is exactly what the detail sheet prints, redrawn after every edit. Drag a terminal along the box to move it; drag a wire end (landed or loose) onto a terminal to land it. The whole wiring diagram is one click below it.
- **Warnings**: a conductor landed nowhere (fix: mark spare), two wires on one terminal, a wire on a terminal that is gone (fix: unland).
- **Rename keeps wires**: a rename carries every landing, resistor, jumper and contact picture with it, as KiCad keeps wires on a renamed pin. So in Isaiah's first case, renaming Data 1 to RS-485 A keeps White on it.
- **Library**: "Save part to library as…" stores the edited part with its terminals in the EDC library file; "Use a library part…" puts a library part in place of this one (its wires then land by name, or show as warnings).
- **Keys**: Tab and Shift+Tab through every field; Enter saves and goes to the same field on the next row; Ctrl+Enter adds a terminal below; Ctrl+Delete deletes the row; Alt+Up and Alt+Down move it; Ctrl+Z and Ctrl+Y are the job's undo and redo; Esc puts back a field, then closes. All from the keymap table.
- **One undo step per edit**: each edit is one `editTypicalWiring` action, named in History ("Rename Data 1 to RS-485 A", "Land Red of L2 on Power +").

### Why not Jspreadsheet for the table

The brief expected Jspreadsheet CE, which already runs the Schedule grid. It was tried on paper and left out: Jspreadsheet keeps one document-wide key handler and one "current" sheet, which the Schedule grid already wraps with its own key sink (`schedule-grid-keys.ts`); a second instance in a modal would fight it for Delete, arrows and Ctrl+Z. The terminal table is also not a spreadsheet: a handful of rows, each with its own grip, kind dropdown and delete button, and no ranges, fill or paste. Plain form controls give full Tab and Enter flow, real dropdowns on a phone, and screen reader names for free. The table borrows the grid's cell look (header fill, hairlines, 28 px controls) from Plot's tokens.

## Terminal symbols

Every terminal is now the same plain open circle, the IEEE 315 / ANSI terminal symbol, whatever holds the wire (screw, spring or pigtail). The circle with a diagonal slash came only from Schneider's pasted card reader block on SE-011 and is gone. Filled dots stay for splices and junctions only.
