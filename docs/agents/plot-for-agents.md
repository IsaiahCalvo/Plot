# Plot for agents

How an AI agent works on Plot jobs: what a job holds, the `plot` command line, and the rules every drawing must keep. The skills `.claude/skills/plot/` (everyday edits) and `.claude/skills/plot-new-system/` (bring in a new product line) point here.

## Run it

- `node bin/plot.mjs <command> …` (or `npm run plot -- <command> …`). Examples below write `plot` for that. `plot help` lists every command; add `--help` to one for its usage.
- **Jobs root:** `PLOT_JOBS_ROOT`, or `--root <folder>`. Use a throwaway folder unless Isaiah asks for a real job. Never point a test at his OneDrive `Documents\Projects` folder.
- **Headless is the default.** No app needs to be open: without `PLOT_URL`, `plot` reads and writes the `.plt` files in the jobs root itself. If the app has that job open with nothing unsaved, it picks up each write within about two seconds and shows it as "Outside edit: …", one Ctrl+Z step (Isaiah, 2026-10-02).
- **With the app running** (optional) (`npm run dev`), set `PLOT_URL=http://127.0.0.1:5173` and every command runs inside the app's own server (`POST /api/agent/run`). Same commands, same replies.
- **Output is JSON.** A write replies with `label` (the step's name in History), `changes` (`added`, `removed`, `changed` by name) and the file `revision`. A mistake replies `{"ok": false, "error": "…", "usage": "…"}` and exit code 1, and writes nothing.
- `--dry-run` on any write shows the change without saving (`undo` and `redo` too). Commands that write files outside one undo step (`job new`, `job rename`, `job issue`, `sheet print`, `part save`, the renders) refuse it. `--label "words"` names the step.
- **A flag a command does not take is refused**, never ignored: the error lists the flags it takes. `plot <command> --help` prints its usage; the usage names every flag.

## The model in one screen

Full glossary: `CONTEXT.md`. What an agent needs:

- **Job**: a job folder holding one or more **PLT** files (`Job/Job.plt`). Name a job by its folder when it holds one PLT, else by `Folder/File.plt`.
- **Sheet**: one page, named by drawing number (`B01`). Section B is floor plans; L, O, K, M, V and T hold the generated detail Sheets.
- **Viewport**: the drawing area inside the title block. Device and Shape points are Viewport inches, y grows down. `plot sheet list` gives each Sheet's clear area.
- **Block**: what you drop (C camera, CR card reader, D door, WAP…). `plot block list`. A **Device** is one dropped Block, named by its tag (`C-1-01`). A Device can be on the Schedule only (unplaced).
- **Typical**: a numbered install detail (`A1`, `B4`, `N1`). It is drawn from its **wiring**: parts with terminals, cables with conductors landed on terminals. Devices point at a Typical; renumbering never loses them. Giving a Device its first Typical of a kind adds that kind's detail Sheet (L01 for doors); the step's `changes` say so.
- **Cable Type**: a code from `docs/spec/v2/cable-codes.md` (A1 CAT 6, L1 OSDP reader, L4 lock…).
- **EDC library**: Typicals and parts saved for every job, in `plot-typicals-library.json` in the jobs root, on top of the ones Plot ships.
- **Stencil art**: makers' drawings turned into line work, one bundle per maker in the repo's `vendor-art/` folder (private repo, EDC's own drawings only). `PLOT_VENDOR_ART` points Plot at another folder.

## Every command

`plot help` prints every usage; `plot <command> --help` one. This table names them all (`test/agent-docs-commands.test.ts` fails when one is missing, or when these docs show a flag a command does not take).

| Job | Commands |
|---|---|
| Jobs | `jobs`, `job new`, `job show`, `job rename`, `job issue` (its reply lists every warning the desk's Issue shows: title block, Patching cells, TBD Typicals, link problems, set gaps, panel findings, Typical numbers; a whole-set Issue adds the Drawing List's attached PDFs at the end), `sheet print <job> C02 --draft` (one Sheet alone, marked DRAFT — NOT FOR CONSTRUCTION; nothing recorded) |
| Undo | `undo`, `redo`, `history` (command-line steps, kept in `.plot-history/` beside the PLT) |
| Sheets | `sheet list`, `sheet add`, `sheet duplicate`, `sheet number-by-floor <job> [--section B]` (the Section's plan Sheets in floor order, P2, P1, 1, 2 ... Roof, numbered that way in one step), `sheet delete`, `sheet title` (site, address and Systems Description are set-wide), `sheet floor` (2, P1, M1 for a mezzanine, R for the roof), `sheet own-site`, `sheet north`, `sheet diagram`, `sheet set <job> C02 --in-set off` (a draft: no Drawing List row, no "Sheet N of M", left out of Issue; `on` puts it back) |
| Floor plan | `sheet plan` (a PDF page, PNG or JPEG under a plan Sheet, at a standard scale; `sheet plan <job> B01 --crop x0,y0,x1,y1` keeps only that part of the page, as AutoCAD XCLIP, and `--uncrop` shows it all; a page of a many-page PDF goes in alone, `--whole-file` keeps the set), `sheet scale` (two points a known length apart; a Sheet with no floor plan, such as a lot with only a pole on it, takes `--scale "1\" = 20'-0\""`), `sheet rotate-plan` (turn the plan and everything on it 90°, `--ccw` the other way; a long strip of a plan then fits larger), `sheet notes` (numbered notes and markers; `--from-library "Field verify"`), `sheet layer` (show, hide or lock a Layer on a Sheet), `sheet display <job> B01,B02|all --tone faded|color --opacity 50` (Faded screens the plan gray; Color keeps a colored zone map or aerial, and a lower opacity prints it light, as plot screening does. Place a colored map as it is: fading it yourself first loses the colors for good) |
| Read an old set | `plan text <file.pdf> --page 4` (every line of words with its spot, in points from the page's top left; `--find "^C-\d"`, `--box x,y,w,h` in inches; `--job <job> --sheet B01` adds each spot on that Sheet, lined up by the room names the page and the Sheet's plan share; `--strokes [--color 444444]` adds the stroked lines, the solid shapes and each picture's box). See "Rebuild an existing set" below |
| Notes library | `notes library list`, `notes library add "<name>" --text "words"`, `notes library remove "<name>"` (EDC's notes for every job, in `plot-notes-library.json` in the jobs root) |
| Viewports | `viewport list`, `viewport add <job> --sheet B01 --crop x,y,w,h [--scale 1/4"] [--title] [--shape "x,y ..." \| --notch tr] [--callout box\|cloud]`, `viewport set <job> B01/2 [...]`, `viewport remove` (several views of one plan on a Sheet) |
| Blocks | `block list`, `block find` (whole words: lock is not clock), `block add`, `block typical` (both take a library code the job lacks, like M4, and copy it in), `block edit <job> <block> [--name ...] [--symbol ACP\|none]` (rename it, or set the 2 to 4 capitals its head-end box prints), `block delete` (a Block no Device uses), `device block <job> ACP-1-01,ACP-1-02 --block "Existing ACP"` (move placed Devices to another Block, tags kept) |
| Devices | `device list`, `device add`, `device set`, `device move`, `device delete`, `device renumber`, `device status` (New, Existing, Relocate, Remove), `device range` (gateway circles, radio beams, Aim at), `device view` (a camera's heading, view angle, purpose, and --reach to stop its cone), `device import --survey points.json --sheet B01 --map "NDEB=CR:C3"` (Survey's marked points as Devices, through where the same page sits on the Sheet; its tag becomes the old tag) |
| Cable Types | `cable list`, `cable add`, `cable edit`, `cable delete`. `cable edit <job> A1X --existing yes` marks cable the job reuses (stays on the Cable Schedule as "existing, reused", off the BOM, no landing asked); `cable edit <job> L1 --by others` or `cable edit <job> all --by others` marks cable another trade furnishes (off the BOM, still landed) |
| Typicals | `typical list`, `typical show`, `typical new`, `typical edit`, `typical wiring`, `typical terminal`, `typical code`, `typical renumber` (close up numbers that skip, as Issue's Renumber Typicals), `typical delete`, `typical render`, `typical save-to-library` |
| Mounting heights | `heights list` (each kind of part, its height, the Typicals that use it, and what Plot moved to keep ADA), `heights set <job> "card reader" 44 [--from floor\|frame\|ceiling]`, `heights reset <job> "card reader"` |
| Checks | `check` (every wired Typical in a job), `spec check` (a wiring file), `part check` |
| Wiring files | `spec presets`, `spec preset`, `spec from`, `spec render` |
| Library | `library list`, `part show`, `part save`, `stencil list` |
| Closets | `closet list`, `closet add`, `closet edit`, `closet delete`, `closet floor-rule`, `closet wall` (`--wall`, `--network`, `--switches`, `--rack auto\|6\|12\|18\|existing`, `--plot wall,rack\|all` for Plot's choice; each choice is a hand change in `override list`), `closet spot` (its "MDF (108)" tag on a plan), `closet land-all` (Land all: data cables onto the closet switch), `sheet building`; a Device's own closet is `device set --closet "IDF 1"\|none\|floor` (none: it runs to no closet; a panel then lists on G01 at its Location and on no wall layout; floor: back to the floor rule) |
| Hand wall and panel layouts | `hand-gear new <job> [--kind wall\|panel]`, `hand-gear parts`, `hand-gear list`, `hand-gear add <job> G06 <part> [--x --y \| --rack RACK-1 --u 5]`, `hand-gear move`, `hand-gear edit`, `hand-gear delete`, `hand-gear scale`, `hand-gear closet <job> G07 --closet MDF\|none` (a layout he draws from the Equipment Stencil; its tables sum what is placed) |
| Wall layout boxes (Section G) | `gear list [<closet>]` (each box: slot, tag, maker, model, size, rack units, amps, by whom, why Plot chose it, your changes, the models it swaps to), `gear catalog`, `gear set <closet> <box> --model\|--by\|--offset` (a typed `--model` takes `--maker`, `--description`, `--size WxH`, `--units`, `--amps`; on a box already typed these change it without `--model`), `gear add <closet> <catalog id> [--tag]`, `gear hide <closet> <box> [--show]`, `gear reset <closet> [<box>]` |
| Riser (Section C) | `riser show`, `riser main`, `riser backbone add`, `riser backbone edit`, `riser backbone remove`, `riser systems`, `riser sites` |
| Shape style | `shape list <job> B01` (ids, kind, Fill, outline), `shape hatches` (ANSI31 … GRASS), `shape hatch <job> B01 --at 10,8 [--fill solid\|hatch:NET3] [--fill-color 555555]` (the Hatch tool: fills the area lines, arcs or Walls close around the spot, islands left empty), `shape style <job> <id,id> [--fill none\|solid\|hatch:BRICK] [--fill-color d32f2f] [--hatch-scale 0.5] [--hatch-angle 45] [--line-color 16324f] [--line-weight 0.02] [--line-dash solid\|dash\|dashdot]`: one undo step; Fill goes on walls, rectangles, circles, clouds and closed polygons. Leave the `#` off a hex code: a shell reads it as a comment. `shape wipeout <job> B01 --box 12,8,1.5,1 \| --points "x,y x,y x,y" \| --ids <id,id> [--color plan\|paper\|5a5f63]` hides part of the plan (AutoCAD WIPEOUT): a fill under every other Shape whose outline never prints; `plan` (default on a picture) takes the picture's color round it (PNG or JPEG). `shape picture <job> B01 --file /full/path/photo.jpg --box 2,3,6` places a photo (JPEG or PNG; no height keeps its shape) for a photo key: a camera's spot or view beside the plan, with a callout naming its tag |
| Plan extras | `pathway list`, `pathway add`, `pathway edit`, `pathway delete`, `device tag`, `matchline list`, `matchline add`, `matchline target` |
| Schedules | `schedule list` (all 18 tables: `camera-grid`, `door`, `patching`, `access`, `cable`, `av`, `bom`, `lens`, `zones`, `amps`, `stations`, `clocks`, `intrusion` (the Intrusion Zone Schedule), `demo` (the Demolition List; `demolition` finds it too), `enclosure`, `board`, `termination`, `cableTypes`, each with its `key` column, its `white` columns and whether it takes `import`), `schedule show <job> <table>` (`camera` is the printed Camera Schedule, N Sheets), `schedule sheets <job> <schedule> [--off]` (every schedule the job needs prints by itself once it has a row, camera on N01 and Patching on D01; `--off` takes one off the set until you put it back; the Door Schedule prints as the Access Control Point Schedule and the Camera grid as the Camera Schedule), `schedule columns <job> cable --print "Cable Tag,From,To,Length" [--order ...] [--sort From] [--desc] [--reset]` (what it prints, saved in the job; `patching` too, Tag always prints; Excel follows the same order, every column kept, the unprinted ones last), `schedule rounding <job> [up\|up-tenth\|nearest]` (how the Cable Schedule rounds each run to whole feet, for the whole job; the Cable Schedule's page card has the same pick), `schedule licenses <job> [1\|3\|5\|10]` (the Verkada license term the Bill of Materials buys, job-wide; 3 is EDC's default), `schedule set <job> termination --row D-1-02 --col Port --value "Reader 1"` (moves a door on its panel, same refusals as `panel port`; a blank value puts Plot's port back; a door you did not name is D-<floor>-<number> on every page; the reply's `alsoChanged` and `message` name any other door it moved, like "It also changed D-1-06's Port from Reader 1 to Reader 2.") |
| Bill of Materials | `bom add <job> --description "Card pack, 50 cards" [--item Cards] [--maker Verkada] [--part EV3] [--qty 2] [--system "Access Control"] [--where "Front desk"]` (a loose item no Device or Typical stands for: card packs, reader back plates, an intercom hood; it prints under Other Items), `bom set <job> --ref EV3 --qty 3` (a blank value clears that cell; an item left blank goes), `bom remove <job> --ref EV3`, `bom items <job>` (each with its id). The desk's grid takes them in the blank Other Items row at the BOM's foot. |
| Schedule cells and Excel | `schedule set <job> cable --row C-1-01 --col Location --value "Corridor 104"` (or `--reset`) types one white cell as the grid does; `schedule note <job> cable [--row C-1-01 --col Location [--text "Verify with the PM" \| --delete]]` lists, reads, writes or takes off Excel-style cell notes (the grid's Shift+F2; never printed or exported); `schedule export <job> cable [--out cable.xlsx]` writes the desk's Export and keeps the copy the next import compares against; `schedule import <job> cable --file cable.xlsx [--keep plot\|excel] [--dry-run]` brings it back (see below); a `.csv` or `.tsv` with a header row (the key column and the ones you change) comes in the same way |
| Your own tables | `table list`, `table add <job> --title "Owner Equipment" [--section G] [--columns "Tag,Description"] [--file owner.xlsx]` (a new Sheet holding the table; a file's header row names the columns), `table columns <job> <table> [--add] [--rename Old=New] [--remove] [--move Qty --before Notes] [--title]`, `table rows <job> <table> [--add '[["OE-1","TV"]]'] [--row 3 --col Room --value 104] [--delete 3,4] [--insert 2] [--clear]`, `table import <job> <table> --file owner.xlsx [--keep plot\|excel]`, `table export`. A table is named by its id (`t1`), title or Sheet; it prints in the schedule style and runs on to more Sheets; what prints is `schedule columns <job> custom:t1 --print ... --sort ...` |
| The job's Excel | `patching apply <job> [--keep plot\|excel] [--block TAG=Block ...]` applies the Patching Schedule workbook beside the PLT, as the desk's Apply does (see below) |
| Front of the set | `front show`, `front add`, `front set`, `front combine`, `front legend`, `front abbreviation`, `front revision`, `front rfi` (a Pending RFI Log row: `--gc 112 --se 7 --description "..."`, `--edit 1`, `--delete 1`), `front attachment add`, `front attachment edit`, `front cover-picture` (a PNG or JPEG under the cover's title stack, like a campus aerial key: `--file /full/path/aerial.png`, `--remove`), `front attachment delete` (an outside document on the Drawing List as Attached, off the Sheet count: `--title "Manufacturer cut sheets" --file /full/path.pdf`; the PDF prints at the end of a whole-set Issue, and is kept as its own file beside the .plt, which names it; `front show` gives `savedAs`, and `missing` when the folder lost it; `add` replies with the new `row`, the number `edit` and `delete` take) |
| Panels (Section H) | `panel list`, `panel show`, `panel set`, `panel assign`; a door's Panel field is also `device set --panel ACP-1-01`. Hand changes that stick: `panel port <job> CR-1-02 --board B --port "Reader 1"` (or `--plot`), `panel supply <job> ACP-1-01 LPS1 --model FPO250-M8` (or `--plot`), `panel board <job> ACP-1-01 --hide C`, `--show C` or `--add MR52`. Each reply has `landsOn`, `moved` (doors Plot moved out of the way) and the panel's `findings` |
| Pages (see them) | `page list` (every page: kind, recipe and key, generated, hand work, printed), `page show <job> C01` (its items with Refs and sources), `page render <job> C01 [--png f.png] [--pdf f.pdf] [--dpi 100] [--crop x,y,w,h]` (the page as Issue prints it), `page lock`, `page update`, `page compare`, `page detach` (see below) |
| His hand changes | `override list <job> [--page C01] [--unused]`, `override clear <job> <key> \| --page C01 \| --unused \| --all` |
| Anything else | `actions` lists every desk action with its fields; `act <job> --action '<json>'` applies any of them (cable runs and equipment: `addEquipment`, `landRun`, `setRunLabel`, …) |

Every write goes through the desk's own action door (`applyAction`), so a command can do nothing the desk cannot, and each command is **one undo step**. Inside `act` JSON use ids (`plot device list` shows them); everywhere else use the names on the drawing.

Names the first-wave commands take: a closet by its name (`MDF`, `"IDF 2"`, or `"IDF 1, Gym"` on a campus); a backbone by `--from`/`--to` closets (`--number 2` for a second one between the same two); a pathway or match line by its Sheet and number (`B01/2`); a panel by its ACP tag. `plot device list` shows each Device's `closet` and why (`override`, `floor`, `nearest`). `plot actions` follows the `PlotAction` union itself, so a new action appears there the day it is added; `test/agent-cli-catalog.test.ts` fails if one is missing.

## See a page

Plot draws most of the set itself (riser, wall and panel layouts, schedules, detail Sheets, the front). Three commands let you see it without printing the whole set:

- `plot page list <job>`: every page with `kind` (`riser`, `wallLayout`, `panelType`, `boardSchedule`, `enclosureSchedule`, `schedule`, `patching`, `detail`, `cover`, `legend`, `drawingList`, `floorPlan`, `drawing`), the `recipe` and `key` Plot draws it from (`riser:1`, `wall:<closet id>`, `panelType:<ACP device id>`, `schedule:access:1`, `detail:door:1`; null on a page you draw; a page keeps its key when its number changes, so his notes and typed title go with what it shows), `generated`, `handWork` (`"2 Shapes"`, `"3 Notes"`, `"1 Marker"`, `"typed title"`) and `printed` (Issue prints it).
- `plot page show <job> C01`: the page's items, each with its Ref (`device:<id>`, `closet:<id>`, `backbone:<id>`, `typical:<id>`, `riser/group/<key>`, `wall/<closet>/<box>`) and `source`, the command that changes it. A riser lists each group with its Devices, closets and backbones; a wall layout each box and the Devices that land on it; a panel page `panel show` for each panel of the type; a detail Sheet its Typicals and the Devices on each; a schedule page its header and rows, each with its Devices; a plan its Devices, pathways and notes.
- `plot page render <job> C01`: draws that one page with Issue's own code, so it matches the issued PDF's page (same title block, "Sheet in Set 6 of 19" and all). It writes `C01.png` in the current folder unless you name a file with `--png`; `--pdf file.pdf` writes the one-page PDF too (or alone). `--dpi` is 36 to 300 (100 by default: an Arch D page is 3600 x 2400 px); `--crop 2,3,10,8` draws only that box, inches from the paper's top left corner, to read small words. The PNG is pdf.js in Chromium, as a PDF reader shows it. Then read the PNG.
- `plot override list <job> [--page C01] [--unused]`: his hand changes to pages Plot draws, from one store keyed `<recipe>/<item>/<prop>`: a dragged riser label (`riser/group/<group key>/offset`), a Legend row hidden or added (`legend/symbol/<block id>/hidden`, true hidden, false shown with none placed), a wall layout box (`wall/<closet key>/<slot>/model|byOthers|hidden|offset`, and `wall/<closet key>/add#<n>/box` for a box he added), and a panel change (`panel/door/<ACP id>/<door id>/port` = `{ board, port }`, `panel/supply/<ACP id>/<LPS1>/model`, `panel/board/<ACP id>/<letter>/hidden`, `panel/board/<ACP id>/added` = models). Each row has `words`, `pages`, `used` (false when its item is gone), `value`, `by` and `at`. `plot override clear <job> <key>...` (or `--page C01`, `--unused`, `--all`) puts Plot's value back in one undo step.
- `plot gear list <job> [MDF]` shows every box Plot hangs on a closet's wall and in its rack. Change one box with `plot gear set <job> MDF UPS-1 --model UPS3000` (a catalog id or part number from `gear catalog`, or a part number Plot does not know, drawn as a plain box at the size of Plot's pick unless you give `--units 3` in the rack or `--size 12x16` (inches) on the plywood, with `--maker Eaton --description "UPS 1500VA"` and `--amps 12` (its draw at 120 VAC for the current table, else Plot's pick's); same kind only; on a box already typed, `--description` or `--amps` alone changes just that), `--by others|edc|plot`, `--offset 6,-2` (inches right and down on the plywood; rack boxes sit by rack unit and do not move). `plot gear add <job> MDF FE` adds a catalog box (rack gear into the rack, the rest on the wall) with the next free tag (FE-2); `gear hide <job> MDF NVR-1` takes one of Plot's boxes off (`--show` brings it back; hiding an added box removes it); `gear reset <job> MDF [UPS-1]` puts Plot's choices back. A box that is a Device on the plan or part of a panel (ACP-1-01, its LPS and DPS, a switch on the plan) takes only `--by` and `--offset`: change it on the plan. The rack frame's size is `closet wall --rack`. G02's drawing, key, current table and rack, and G01's Enclosure Schedule (a wall enclosure by others or added says so in Notes) all read the result, and `page render G02` shows it.

Lock a page Plot draws so it keeps its drawing while the job changes (slice 13, `docs/ui/ux-architecture/page-states.md`): `plot page lock <job> C01 [--revision 1]` (or `--all`); it prints as locked. `page list` and `page show` give `state` (`live`, `locked` with `lockedAt`, `lockedFor` and `outOfDate`, or `detached`). `plot page compare <job> C01` says whether the job moved on and each changed area with its box (a riser group, closet or backbone; on other pages a box with its words or a table row), new or gone, plus `goneWords`; `plot page update <job> C01` (or `--all`) takes Plot's drawing now and keeps hand changes; `plot page detach <job> C01` turns a riser, wall, panel, schedule or detail page into plain Shapes, grouped per item, one way.

A wall or panel layout you draw yourself (`plot hand-gear new|add|move|list`) feeds the set: its enclosures list on G01's Enclosure Schedule, and `plot hand-gear closet <job> G07 --closet MDF` ties it to a closet, so G01 lists them under that closet and the riser's closet box shows its racks, boxes and panels. `--closet none` unties it; untied, G01 lists them under the layout's own page and the riser leaves them out.

Check a generated page: `page render`, read the picture, and `page show` to find the Device or closet behind what looks wrong; fix it on the model (`device set`, `closet edit`, `riser backbone edit`), never by drawing over the page.

## The desk and the command line together

- When the job is open in the desk with nothing unsaved, the desk picks up each command within about two seconds, shows "Outside edit: …", and adds it to History, so **Ctrl+Z in the desk takes back an agent's step**.
- If Isaiah has an edit waiting to save, his save stops and asks (keep his as a copy, or load the saved job). Nothing is written over.
- `plot undo` refuses once the desk has saved over a command-line step; undo it in the desk instead.

## Speed

Each `plot` command starts Node and reads the whole PLT. `bin/plot.mjs` runs Plot from one bundled file in `src/.plot-cli/` with Node's compile cache (bin/cli-bundle.mjs), so `plot help` takes about 0.8 s and a write on a 500-Device job about 1.4 s; the first run after an edit builds the bundle again (about 4 s). `PLOT_BUNDLE=0` loads the TypeScript file by file instead (kept stripped in the system temp folder; `PLOT_TS_CACHE=0` turns that off). Build a job in few commands: `device add` takes several `--at`, or `--from` a JSON list or CSV file, as one undo step, and `plot act` takes several actions in one step. A batch is far faster than single commands on a big job: the schedule and wall layout pages are laid out once at its end, not after each Device (Watchung, 40 adds over 500 Devices: about 4 s in one command, about 3 s for each single command).

## Recipes

```sh
plot job new "Maple School" --name "Maple Street School" --systems "Access Control and Video Surveillance" --job-number 24-118   # A01-A03 front Sheets and B01, as the desk's New Project; --systems and --job-number are optional, as in its dialog
plot sheet add "Maple School" --section B --name "Second Floor" --floor 2
plot device add "Maple School" --block C --sheet B01 --at 12,8 --location Lobby --model CD43   # gets N2 and A1 from its Block
plot device add "Maple School" --block C --sheet B01 --at 6,3 --at 9,3 --at 12,3 --location Hall   # three cameras, one undo step
plot device add "Maple School" --from devices.json        # many Devices, one step: [{"block":"C","sheet":"B01","at":"12,8","location":"Lobby"}, ...]
plot device add "Maple School" --block C --sheet B01 --from spots.csv   # CSV: a header of flag names (at,location,ip ...); a column left out takes the command's flag
plot device add "Maple School" --block C --sheet A01 --at 6,3   # refused: "A01 is not a floor plan. Place Devices on B01 or B02." Devices go only on Section B plans
plot device move "Maple School" C-1-01 --by 2,0
plot device move "Maple School" C-1-05 --sheet B03         # Move to Sheet: same Device on another floor plan, keeps tag, IP, MAC, cable and landing
plot device set "Maple School" C-1-01 --ip 10.0.0.21 --switch IDF1-SW1 --switchPort 14
plot typical new "Maple School" --from-library A1
plot device set "Maple School" CR-1-01 --typical A1 --cable L
plot check "Maple School"
plot typical render "Maple School" A1 --out a1.svg --png a1.png
```

Change a Typical's wiring: `plot spec from <job> A1 --out a1.json`, edit the JSON, `plot spec check a1.json`, then `plot typical wiring <job> A1 --wiring a1.json`. One landing: `plot typical terminal <job> A1 --edit '{"op":"land","cable":"L4","conductor":0,"to":{"part":"ML","terminal":"Lock +"}}'`.

### A whole job, start to finish (no app open)

Proven end to end in `docs/ui/build-v4/CLI-E2E.md` and `CLI-E2E-2.md` (a mixed Verkada job, a LENS, paging and clock job, a Mercury job). Paths to files are full paths.

```sh
plot job new "Oak Ridge" --name "Oak Ridge Middle School"          # A01-A03 and B01, with general notes on B01
plot sheet add "Oak Ridge" --section B --name "Second Floor" --floor 2
plot sheet title "Oak Ridge" B01 --field drawingTitle --value "First Floor Plan"
plot sheet title "Oak Ridge" B01 --field systemsDescription --value "Security, Network and Paging"   # set-wide
plot sheet plan "Oak Ridge" B01 --file /full/path/plans.pdf --page 1   # placed at the largest standard scale that fits
plot sheet plan "Oak Ridge" B02 --file /full/path/plans.pdf --page 2
plot sheet plan "Oak Ridge" B03 --file /full/path/plans.pdf --page 3 --crop 60,170,1380,1060   # only the plan, no title block or notes; the cropped part picks the scale
```

**Crop plan.** An architect's page carries a title block, key plan, code boxes and notes around the floor plan. `--crop x0,y0,x1,y1` keeps only the part between two corners, in points from the page's top left as it shows (after /Rotate, as `plan text` gives them); the rest hides on the desk, in `page render` and in the issued PDF, and key plans and added views follow it. With `--file` the cropped part picks the largest standard scale that fits and is centered in the Viewport. `--crop` without `--file` crops the plan already there, without moving it; `--uncrop` shows the whole page again. Placing the same page again keeps its crop. The reply adds `plan.crop` and `plan.shown` (the cropped part's box on the Sheet). On the desk it is Crop plan (type `XC`, or right-click the plan, or the Floor plan panel): pick two corners. Remove crop brings the page back.

A camera whose `--switch` names field gear out on the plan (`--switch SOL-1-01 --switchPort "PoE 1"`, the Gridless Sentry on its pole) runs to that Device: the Cable Schedule ends it there and measures to it (`pathway add --kind homeRun --to SOL-1-01`, else an estimate), and the riser and the closet's patch panel leave it off.

`sheet plan` replies with `plan.box` (where the page sits, Viewport inches), `plan.pointIn` and `plan.drawingScale`. A spot on the PDF page (points from its top left, as PyMuPDF gives them) is at `box.x + px * pointIn`, `box.y + py * pointIn` on the Sheet; place Devices there. A page with no printed scale: `--printed "1/8\" = 1'-0\""`, or `--fit` and then `plot sheet scale <job> B01 --from x,y --to x,y --length "240'" --snap "3/32\" = 1'-0\""`.

```sh
plot closet add "Oak Ridge" --floor 1 --room 1-05                   # MDF
plot closet add "Oak Ridge" --floor 2 --room 2-05                   # IDF 1, with its backbone
plot closet spot "Oak Ridge" MDF --sheet B01 --at 26.1,8.0          # the "MDF (1-05)" tag, centered there
plot device add "Oak Ridge" --block C --sheet B01 --at 9.27,10.6 --location Corridor   # N2, A1
plot device add "Oak Ridge" --block CR --sheet B01 --at 5.25,10.6 --door 100A        # Verkada door A6, cable L
plot device set "Oak Ridge" CR-1-02 --typical A7                     # a library code comes into the job
plot device add "Oak Ridge" --block ACP --sheet B01 --at 5.6,15.6 --location MDF     # panel, H Sheets
plot device add "Oak Ridge" --block WAP --sheet B01 --at 6.46,6.85
plot device add "Oak Ridge" --block SPK --sheet B01 --at 7.5,6.0 --zone 1           # paging needs a zone
plot device add "Oak Ridge" --block AMP --sheet B01 --at 6.0,15.6 --location MDF
plot device add "Oak Ridge" --block CW --sheet B01 --at 8.0,5.5                     # clocks: CW, MC, CP...
plot device add "Oak Ridge" --block LDB --sheet B01 --at 12.0,10.6                  # LENS: LDB, ST-I, "LENS IP"...
plot device add "Oak Ridge" --block CD53 --sheet B01 --at 14,10.6                   # a Verkada camera Block by its model (Block "Verkada CD53"; CB53 finds "Verkada CB53-E")
plot device set "Oak Ridge" LENS-1-01 --typical X7                                  # The LENS IP head end Block has no default Typical (X7 to X9); ATS takes X8 by itself
plot closet land-all "Oak Ridge"                                                    # every waiting data cable onto its closet's switch, "SW-MDF"; run it again after new data Devices
plot schedule columns "Oak Ridge" cable --print "Cable Tag,From,To,Length"         # what the Cable Schedule prints
plot patching apply "Oak Ridge"                                                     # take his edits from the job's Excel
```

The job's Excel (`<job> Patching Schedule.xlsx`, beside the PLT) is written on every save, unless it holds edits the job lacks; then a write's reply says "Your job Excel has edits Plot lacks ... run plot patching apply <job>". `plot patching apply <job>` does what the desk's Apply does:

- It matches rows by Tag with Survey's rules and replies "Imported from Excel. Updated 2 Devices, added 1 Unplaced." A new tag whose prefix names an IP Block comes in as an Unplaced Device; a row Plot can't place is listed under `review`, and `--block C-1-09=CD53` adds it on a second run.
- A cell changed in Plot and in Excel since the last copy stops it with nothing written: "Plot and Excel disagree on 1 cell ... run it again with --keep plot or --keep excel", with each cell's two values.
- The workbook it applied goes to the job's backups folder as `applied-<time> <job> Patching Schedule.xlsx`, and the job's Excel is written again from the job. It is one undo step; `--dry-run` shows the changes and writes nothing.

Any table with white cells goes through Excel the same way, by file (`schedule list` says which: `import: true`):

```sh
plot schedule export "Oak Ridge" cable --out cable.xlsx          # keeps the white cells as the base copy
# ...someone edits two Locations in Excel...
plot schedule import "Oak Ridge" cable --file cable.xlsx         # "Imported from Excel. Changed 2 cells on 2 cables."
plot schedule import "Oak Ridge" cable --file cable.xlsx --keep excel   # after "Plot and Excel disagree on 1 cell"
plot schedule set "Oak Ridge" cable --row C-1-01 --col Location --value "Corridor 104"
```

- Rows match by the table's `key` column (Cable Tag, Tag, Device Name, Point Name, Amp Tag); a key on two rows (a composite cable's parts) matches in order. Each white cell takes Survey's rule against the last export or import: one side changed it, that side wins; both changed it, it stops with nothing written until `--keep plot` or `--keep excel`. With no export yet, Excel's cell wins.
- Gray cells (Plot's own values: Cable Type, Length, Termination Location) never come in; the reply counts them ("1 cell was Plot's own value and stayed."). A row with a key Plot lacks is listed under `notImported`. On the Camera, Door and Patching Schedules a new Tag comes in as an Unplaced Device of the job's Block, as the desk's Import does.
- The whole import is one undo step named "Import 2 cells into Cable Schedule". BOM, Zones, Enclosure and Board have no white cells: they export only.

Panels: a Verkada AC42 (or AC12) takes up to four PIM400-485s (C2 doors, M4 gateways), all chained on Door 1's RS-485 (Reader 1 on the AC12). Wired doors then take Doors 2 to 4; a fifth PIM warns. The AC41 takes its PIMs on the AUX cassette. An AC62 or AC43 takes no PIM; `panel list` and `job issue` say so.

Wireless locks and radios need a Block of their own, and coverage needs a scaled plan:

```sh
plot block add "Oak Ridge" --name GW --figure gateway --category "Wireless Locks" --typical M4
plot device add "Oak Ridge" --block GW --sheet B01 --at 20.5,10.3
plot device add "Oak Ridge" --block CR --sheet B01 --at 23.3,8.9 --typical C1         # a wireless lock
plot device range "Oak Ridge" GW-1-01 --reach 200     # the maker's reach; no flags shows coverage and gaps
plot block add "Oak Ridge" --name PTP --figure equipment --category Network --typical M9
plot device add "Oak Ridge" --block PTP --sheet B01 --at 27.3,5.3
plot device add "Oak Ridge" --block PTP --sheet B01 --at 5.3,16.0
plot device range "Oak Ridge" PTP-1-01 --aim PTP-1-02  # both radios on one Sheet
plot sheet layer "Oak Ridge" B01 Coverage --show       # the Coverage Layer starts hidden
```

Then the rest of the set: `pathway add`, `matchline add`, `riser backbone add|edit`, `closet wall`, `closet floor-rule`, `panel set|assign`, `schedule sheets <kind> --off` for a schedule the set should not print, `schedule columns` for what one prints, `sheet notes --add|--marker`, `front set`, `front revision`, `check`, and `job issue` (read its `warnings`). Revise with `device move`, `device set --typical`, `typical code`, `sheet title`, `device delete`, `typical delete`, a second `front revision`, and `undo` (`--dry-run` first when unsure).

### Rebuild an existing set (AI-pointed)

Isaiah hands you an old set (a PDF Plot or someone else issued) and the architect's backgrounds, and wants the job in Plot. You read; Plot draws. Proven end to end on the Sample School: `node scripts/agent-rebuild-proof.mjs` issues it, rebuilds a new job from the PDF with `plot` alone (the original PLT is never read), and compares every page with `page render`. All 23 pages match: 22 pixel for pixel, B01 within a few pixels. The steps below are what that script does; `scripts/agent-rebuild/` holds its reading rules.

1. **Read the set.** `plot plan text set.pdf --page N` for each page (the first reply gives `pages`). Each line has its words, `x, y` (left end, baseline) and `cx, cy` (middle), in points from the page's top left; a turned title block's lines carry `angle: -90`. The drawing number is the title block's `A01`-style word at the far right. Tables read by their header row: a cell belongs to the header nearest it, by left edge or by middle. Headers may be centered over left-set cells (the Patching Schedule's are bold and centered), so a table starts half a column left of its first header's middle, not at the header's own left end. A header may wrap: the Access Control Point Schedule prints "Typical Wiring" over "Detail", so read the band of header words, not one line.
2. **Make the job from the title block.** `job new <folder> --name "<project>" --systems "<Systems Description>" --job-number <n>`, then `sheet title <job> B01 --field site|address --value ...` (set-wide) and `front set <job> --submittalNumber ... --status ...` (a status Plot does not list goes in as `--status Custom --customStatus "For Review"`).
3. **Sheets and plans from the Drawing List.** `sheet add <job> --section B --name "Site Plan" --floor 1` for each plan Sheet after B01, `sheet title <job> B02 --field drawingTitle --value ...`, and `sheet plan <job> B01 --file architect.pdf` (Plot's own sheets, C to T, come by themselves as the job fills).
4. **Typicals.** Match each code in the Legend's Typicals table to the EDC library by its title (`library list` gives each library Typical's `subtitle`). Give each Block the Typical most of its Devices print (`block typical <job> CR --typical A1`) before you place any, so no other Typical comes into the job; a Device whose bubble names another one gets `--typical` of its own.
5. **Devices from their tags.** `plan text set.pdf --page 4 --find "^[A-Z]{1,4}-\d+-\d{2}$" --job <job> --sheet B01`: each tag's `at` is its spot on the Sheet, lined up by the room names the old page and the Sheet's plan share (`sheet.linedUpBy` says how; a Plot page of a Sheet with a picture under it lines up by its paper). The bubble under a tag reads cable, then Typical (`A1 N2`). The Block is the tag's prefix; a camera's comes from the Camera Schedule's model (`--block CD53` for a Verkada CD53). Place them all in one step: `device add <job> --from devices.json` with `block`, `sheet`, `at`, `location` (the Patching Schedule's, else the Cable Schedule's From Location) and `typical`, in tag order, so Plot numbers them as the old set does. `at` is the spot in Sheet inches from the paper's top left: `"12.5,8.25"`, `[12.5, 8.25]`, or the `{ "x": 12.5, "y": 8.25 }` that `plan text --job` gives, copied as it is (`[{"block":"CR","sheet":"B01","at":{"x":12.5,"y":8.25},"location":"Lobby","typical":"A1"}]`). Most tags print under their Device, so a first guess is 0.42 in less `y` than the tag; step 10 then moves each Device onto its symbol.
6. **The site plan.** `plan text set.pdf --page 5 --strokes --job <job> --sheet B02` gives each picture's box (`images[].at`) and the lines and boxes drawn over it. `sheet plan <job> B02 --file aerial.png`, then `sheet scale <job> B02 --from <left edge> --to <right edge> --length <feet across> --snap "<title block scale>"` (the scale reads true on the paper the set printed on: a paper inch is `72 * sheet.inchesPerPoint` Sheet inches), then `act` with `nudgeUnderlay` to the picture's corner (`{"type":"nudgeUnderlay","sheetId":"B2","xIn":..,"yIn":..}`: despite its name it takes the corner's spot, not a distance; `plot actions <type>` gives any action's fields) and `drawPolyline`, `drawLine`, `drawText` and `drawCallout` for his lines and notes (a dashed stroke keeps its `dash`).
7. **Closets and each Device's closet.** `closet add <job> --floor 1 --name MDF --room 120` for each closet the riser names, MDF first. A Device's closet is its Patching Schedule heading, else the riser group it hangs in ("To Card Readers (Typ. of 1): CR-1-06" under IDF 1), else its Cable Schedule termination; `device set <job> <tags...> --closet "IDF 1"` only where Plot's own guess (`device list` `closet`) differs. A Switch Device homed to a closet becomes its switch.
8. **Switch ports from the Patching Schedule.** Write its rows to a CSV (`Tag,Switch,Switch port`) and `schedule import <job> patching --file ports.csv` (match by Tag, Survey's rules). In a new job pass `--keep excel`: the job has never been exported, so Plot has no last copy to compare with, and any cell where Plot already holds its own value (the switch a Device's closet gave it, a port Land all handed out) and the old set says something else reads as changed on both sides, which stops the import. `--keep excel` says the old set wins those cells. Any table with white cells takes a CSV the same way: `schedule import <job> cable --file rows.csv`.
9. **Door names.** Plot prints a door you did not name as D-<floor>-<number> off its reader, on I01, the H Sheets and the Termination Schedule alike; any other Point Name ("Main Entry") was named by hand. That one goes on its reader (the one whose Typical matches) and on the Devices the plan says to "See CR-1-01" for: `device set <job> CR-1-01 MD-1-01 DC-1-01 --door "Main Entry"`. Then `typical renumber <job>`. The issue waits for step 13.
10. **Each Device onto its symbol.** Plot draws each symbol in its Block's colors over the plan: `plan text <page> --strokes --job <job> --sheet B01` on your own `page render --pdf` and on the old page, group the colored strokes and solid shapes that are not `inPlaced` (not the architect's), and move each Device by how far its symbol sits from the old one of the same colors (`act` with `moveDevices`, one step: `{"type":"moveDevices","sheetId":"B1","deviceIds":[...],"dxIn":..,"dyIn":..}`, ids from `device list`, not tags). Repeat until none moves. An access point drawn in black has no colored symbol: nudge it until its tag prints where the old tag does.
11. **Home runs.** The thin gray (`444444`) strokes are home runs; the solid arrowhead's tip is the closet end, and the nearest `TO IDF 1` word names it: `pathway add <job> --sheet B01 --kind homeRun --points "x,y x,y ..." --to "IDF 1"`. Draw them after step 10 (a route takes the Devices it passes), then make its Devices the ones the Cable Schedule's Pathway column names: `pathway edit <job> B01/2 --devices C-1-01,C-1-02` (or `none`).
12. **Check against the old set.** `page render <job> <sheet> --pdf` each page and compare with the old one (`pdftotext`, a pixel diff); `schedule show <job> cable` against the old Cable Schedule. Plot rounds each run up to a whole foot, and a plan read off a PDF is true to about a thousandth of an inch, so a run can come back one foot off the old set's. The old Cable Schedule's length wins. Round the job the old set's way first, then compare each Cable Tag:
    - **Some runs one foot long, none short:** `schedule rounding <job> up-tenth` (a run a tenth of a foot or less over a whole foot stays that foot). **Runs off both ways, by about half the rows:** the old set rounds to the nearest foot: `schedule rounding <job> nearest`. Then `schedule show <job> cable` again.
    - **Same length:** leave it.
    - **Still one foot off after rounding, or off by more than a foot:** the route or the Device is wrong. Check the Device against its symbol (step 10) and the route against the gray line (step 11). Do not move a Device a hair to fix a length.

    `scripts/agent-rebuild/lengths.mjs` does exactly this on the Sample School. Fix a page through the model (`device set`, `closet edit`, overrides), never by drawing over it. Then `job issue <job>` and read its `warnings`.
13. **The issue, last.** `front revision <job> --number 0 --date 10/01/26 --description Submittal --basis "..." --by EDC` from the title block's revision row and the Drawing List's Revision Log. Record it only once every Device sits where the old set has it: an issue keeps the door numbers and cable tags it went out with, so a door that moves after it keeps the number it had then.

## Fidelity rules (`docs/spec/v2/typicals-decisions.md`)

- A typical matches Schneider one to one. Allowed differences: the device itself, vector art for raster, and formatting Isaiah approves. Nothing else without his sign-off.
- Every terminal is named as the product prints it, with its **role** from the maker's sheet (`source+`, `power+`, `relayNO`…). Never guess a role from the words. Give `drawMa` from the datasheet for anything that takes DC power, and `poe { class, watts }` for anything powered over its RJ45; a home run may give `homePoeW`, the switch port's watts.
- Terminal roles: `source+`/`source-` a supply's outputs; `power+`/`power-` a device's DC inputs, `power~` either way round; `mains`; `signal`; `data` (a jack); `relayC`/`relayNO`/`relayNC` with `contact` naming the set; `ground`; `battery+`/`battery-` a standby battery's terminals, on the battery and on the supply's BAT screws that charge it and feed the load from it when mains power fails. The checker pairs battery terminals only with each other: land BAT + on the battery's + and BAT − on its −, or leave both spare. It reports a battery landed backwards, one side left off, or a device fed from BAT. `audioOut`/`audioIn` say which way audio flows: `audioOut` drives (a line out, a paging output, an amplifier's 70 V output), `audioIn` listens (a line in, an amplifier's TEL BAL input, a speaker's tap). A control input such as MUSIC MUTE stays `signal`. The checker reports an output into another output, an output landed on anything but an audio input, and inputs tied together with no output feeding them.
- Wiring the maker does inside a part goes in the part's `factoryWiring`: `[{ "from": "DC +", "to": "Power +", "note": "optional words" }]`, both ends terminal names on that part. The checker treats each link as a wire (the Altronix ACM8's Power and Control inputs fed from the supply board), `part check` refuses an end the part does not have, and the wiring diagram draws it dashed inside the box, labelled "Factory wired". Never use spec `jumpers` for it; they draw as loose wires.
- Real sizes and heights from the maker; ADA reach ranges hold. Cite the source page in a comment or note.
- Every wire runs through the junction box, so each joint can be tested there.
- A typical is done when `plot check` passes **and** an independent reviewer (a model that did not build it) has looked at the render beside the maker's drawing.
- Never put makers' art, PDFs or bundles in the repo.

## Isaiah's cabling rules (`docs/ui/build-v3/typical-gen/audit/doors-cabling-rules.md`)

- CAT 6 is always A1; CAT 6A is A4. Each cable variant has its own code from `cable-codes.md`.
- REX cable: four conductors. Green/White carry the REX signal; Red/Black power a REX that needs it, else they are spare, cut in the box.
- Lock cable: two conductors. Door contact: two. Card reader: four (OSDP, L1) or six (Wiegand, L5).
- Lock home run: Verkada goes "To Access Control Panel"; AMAG, Lenel and Genetec on Mercury or AMAG boards go "To Lock Power Supply" (EDC uses Altronix).
- A push button that releases a door breaks lock power on one pole; a DPDT button also sends REX on the other.

## Words Plot shows (`docs/ui/writing-rules.md`)

Every label, note and message an agent writes into a job: active voice, "you", present tense, short common words, the answer first, natural English above all. Keep Schneider's own words where a typical reproduces his.
