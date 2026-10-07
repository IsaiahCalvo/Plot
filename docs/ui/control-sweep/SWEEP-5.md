# Control sweep 5 (2026-10-07)

Isaiah's rule, 2026-10-06: every control does what it says. No dead buttons.

## How it was checked

`scripts/control-sweep.mjs --round 5`, on the built test site at 1440 x 900. Sweep 4 checked each modify tool only as armed. Sweep 5 uses each one on B01's plan the way an AutoCAD user does: pick, type the command (TR, EX, O, F, CHA, M, CO, RO, SC, MI, AR, BR, DIV, J), click points, type a value, Enter. Every check reads the result two ways:

- **The saved job**: which Shapes the tool made, changed or took away, and their new geometry (a trimmed Line is shorter, a rotated one stands upright at the same length, an Array of 4 makes 3 copies).
- **The issued PDF**: B01 is issued with the starting drawing, and again after the tool, each on a job of its own. Every issue adds a revision row, so two issues of one job always differ; sweep 5 found that and compares first issues only.

Then the keys around the tools (Ctrl Z, Ctrl Y, Esc in the middle of Move, Space to repeat Move with its typed distance), and every row of an added view's new right-click menu, plus the Delete key it names.

**The sweep is cheaper to run** (`control-sweep-browser.mjs`, `control-sweep-shard.mjs`):

- One browser for the whole run. Each surface and each check gets a new page, and the browser context is thrown away every 40 of them, so memory no longer piles up over 2.5 hours.
- `--shard 2/4` runs one of four parts. The parts are balanced by weight (a surface of checks weighs its number of checks), so they take about as long. Run them one after another, not side by side.
- Each part saves after every try to `shard-2-of-4.json`. `--resume` picks up where a stopped part left off and tries again anything the browser broke under. If the browser itself dies, the run stops with the command to resume, instead of logging every later try as broken.
- `--merge 4` puts the parts together into `last-run.json` and `last-run.md`.

Run it: `node scripts/control-sweep.mjs --round 5`, or in parts:

- `node scripts/control-sweep.mjs --shard 1/4` … `--shard 4/4` (add `--resume` after a stop)
- `node scripts/control-sweep.mjs --merge 4`

Every try: `sweep-5-run.md`.

## Coverage

RESULTS

## What was dead or wrong

| Control | Where | Expected | What happened | Fixed? |
| --- | --- | --- | --- | --- |
| Offset | Dock and O on the command line | Offsets the Shape you click, as AutoCAD's OFFSET does a Line, Polyline, Rectangle, Circle or Arc | Only a Line; anything else said "Click a Line". The copy went to the Shapes Layer whatever the Line was on, and Offset ended after one copy | Yes. Offset takes all five; a typed distance sets how far and the click the side; the copy keeps the Layer, line and fill; the tool stays on until Esc (`edit-offset.ts`, `edit-pointer.ts`; test `control-sweep-5.test.ts`) |
| Fillet and Chamfer | F and CHA | Each Line keeps the part you click | Each Line kept its longer part, whatever you clicked: on two crossing Lines a click on the short part threw that part away | Yes. The clicks travel with the action and each Line keeps the clicked part (`fillet.ts`; test `control-sweep-5-fillet.test.ts`) |
| Fillet radius 0, Chamfer distance 0 | The Radius and Distance pills | AutoCAD's sharp corner: both Lines cut or stretched to meet | A typed 0 read as nothing, so Fillet drew the 0.25 default arc; the model refused 0 ("Radius needs a length") | Yes. 0 makes the sharp corner and adds nothing (same files and test) |
| Fillet arc, Chamfer bridge Layer | F and CHA | The new piece sits with the Lines | Always the Shapes Layer | Yes. It takes the first Line's Layer |
| An added view | Right-click on its frame | A menu, like every other picked thing | Nothing happened | Yes. Work in this view, Pan the plan inside, Turn, Lock or Unlock, Add or Take off the callout, Delete the view (`enlarged-plan-menu.ts`, `manage-ui.ts`; checks `control-sweep-r5-view.mjs`) |
| The paper check itself | `control-sweep-r5-tools.mjs` | Two issues of an unchanged job read the same | Every issue adds a revision row, so the second issue always read as changed | Yes. Before and after are each a first issue, on jobs of their own |
| The sweep runner | `control-sweep.mjs` | Runs in parts and survives a stop | 2.5 hours in one go; a killed browser logged every later try as broken | Yes. As above |

## Checked and works

WORKS

## Checked and not a bug

- **Rotate or Polar array past the frame's edge**: a Line turned 90° about one end, so it would stick out above the plan, lands shifted back inside the frame. That is the frame rule every move follows (`frame-keep.ts`), not a wrong turn. The checks turn about the Line's middle.
- **Join on two Lines that cross but do not meet end to end**: nothing joins, and the command waits for Enter. AutoCAD joins nothing there too.
- **Extend with nothing beyond the end**: it says "Nothing to extend to. Extend stops at another Shape."

## Owned by other helpers, not changed here

The handles helper is replacing the shared resize and rotate handles; no modify tool here goes through them, and no handle code changed. UI audit 19, bug hunt 18, the notes box helper and the title block Expand helper own their own files; this sweep did not touch them.

## What is left

LEFT
