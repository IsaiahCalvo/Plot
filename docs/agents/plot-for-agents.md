# Plot for agents

How an AI agent works on Plot jobs: what a job holds, the `plot` command line, and the rules every drawing must keep. The skills `.claude/skills/plot/` (everyday edits) and `.claude/skills/plot-new-system/` (bring in a new product line) point here.

## Run it

- `node bin/plot.mjs <command> …` (or `npm run plot -- <command> …`). Examples below write `plot` for that. `plot help` lists every command; add `--help` to one for its usage.
- **Jobs root:** `PLOT_JOBS_ROOT`, or `--root <folder>`. Use a throwaway folder unless Isaiah asks for a real job. Never point a test at his OneDrive `Documents\Projects` folder.
- **Headless is the default.** No app needs to be open: without `PLOT_URL`, `plot` reads and writes the `.plt` files in the jobs root itself. If the app has that job open with nothing unsaved, it picks up each write within about two seconds and shows it as "Outside edit: …", one Ctrl+Z step (Isaiah, 2026-10-02).
- **With the app running** (optional) (`npm run dev`), set `PLOT_URL=http://127.0.0.1:5173` and every command runs inside the app's own server (`POST /api/agent/run`). Same commands, same replies.
- **Output is JSON.** A write replies with `label` (the step's name in History), `changes` (`added`, `removed`, `changed` by name) and the file `revision`. A mistake replies `{"ok": false, "error": "…", "usage": "…"}` and exit code 1, and writes nothing.
- `--dry-run` on any write shows the change without saving (`undo` and `redo` too). Commands that write files outside one undo step (`job new`, `job rename`, `job issue`, `part save`, the renders) refuse it. `--label "words"` names the step.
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

## Commands

| Job | Commands |
|---|---|
| Jobs | `jobs`, `job new`, `job show`, `job rename`, `job issue` (its reply lists every warning the desk's Issue shows: title block, Patching cells, TBD Typicals, link problems, set gaps, panel findings, Typical numbers) |
| Undo | `undo`, `redo`, `history` (command-line steps, kept in `.plot-history/` beside the PLT) |
| Sheets | `sheet list`, `sheet add`, `sheet duplicate`, `sheet delete`, `sheet title` (site, address and Systems Description are set-wide), `sheet floor`, `sheet own-site`, `sheet north`, `sheet diagram` |
| Floor plan | `sheet plan` (a PDF page, PNG or JPEG under a plan Sheet, at a standard scale), `sheet scale` (two points a known length apart), `sheet notes` (numbered notes and markers), `sheet layer` (show, hide or lock a Layer on a Sheet) |
| Blocks | `block list`, `block find` (whole words: lock is not clock), `block add`, `block typical` (both take a library code the job lacks, like M4, and copy it in) |
| Devices | `device list`, `device add`, `device set`, `device move`, `device delete`, `device renumber`, `device range` (gateway circles, radio beams, Aim at) |
| Cable Types | `cable list`, `cable add`, `cable edit`, `cable delete` |
| Typicals | `typical list`, `typical show`, `typical new`, `typical edit`, `typical wiring`, `typical terminal`, `typical code`, `typical renumber` (close up numbers that skip, as Issue's Renumber Typicals), `typical delete`, `typical render`, `typical save-to-library` |
| Mounting heights | `heights list` (each kind of part, its height, the Typicals that use it, and what Plot moved to keep ADA), `heights set <job> "card reader" 44 [--from floor\|frame\|ceiling]`, `heights reset <job> "card reader"` |
| Checks | `check` (every wired Typical in a job), `spec check` (a wiring file), `part check` |
| Wiring files | `spec presets`, `spec preset`, `spec from`, `spec render` |
| Library | `library list`, `part show`, `part save`, `stencil list` |
| Closets | `closet list`, `closet add`, `closet edit`, `closet delete`, `closet floor-rule`, `closet wall` (`--wall`, `--network`, `--switches`, `--rack auto\|6\|12\|18\|existing`, `--plot wall,rack\|all` for Plot's choice; each choice is a hand change in `override list`), `closet spot` (its "MDF (108)" tag on a plan), `closet land-all` (Land all: data cables onto the closet switch), `sheet building`; a Device's own closet is `device set --closet "IDF 1"\|none` |
| Wall layout boxes (Section G) | `gear list [<closet>]` (each box: slot, tag, maker, model, size, rack units, amps, by whom, why Plot chose it, your changes, the models it swaps to), `gear catalog`, `gear set <closet> <box> --model\|--by\|--offset` (a typed `--model` takes `--maker`, `--description`, `--size WxH`, `--units`), `gear add <closet> <catalog id> [--tag]`, `gear hide <closet> <box> [--show]`, `gear reset <closet> [<box>]` |
| Riser (Section C) | `riser show`, `riser main`, `riser backbone add`, `riser backbone edit`, `riser backbone remove`, `riser systems` |
| Shape style | `shape list <job> B01` (ids, kind, Fill, outline), `shape hatches` (ANSI31 … NET), `shape style <job> <id,id> [--fill none\|solid\|hatch:BRICK] [--fill-color d32f2f] [--hatch-scale 0.5] [--hatch-angle 45] [--line-color 16324f] [--line-weight 0.02] [--line-dash solid\|dash\|dashdot]`: one undo step; Fill goes on walls, rectangles, circles, clouds and closed polygons. Leave the `#` off a hex code: a shell reads it as a comment |
| Plan extras | `pathway list`, `pathway add`, `pathway edit`, `pathway delete`, `device tag`, `matchline list`, `matchline add`, `matchline target` |
| Schedules | `schedule list` (all 16 tables: `camera-grid`, `door`, `patching`, `access`, `cable`, `av`, `bom`, `lens`, `zones`, `amps`, `stations`, `clocks`, `enclosure`, `board`, `termination`, `cableTypes`, each with its `key` column, its `white` columns and whether it takes `import`), `schedule show <job> <table>` (`camera` is the printed Camera Schedule, N Sheets), `schedule sheets <job> <schedule> [--off]` (every schedule the job needs prints by itself once it has a row, camera on N01 and Patching on D01; `--off` takes one off the set until you put it back; the Door Schedule prints as the Access Control Point Schedule and the Camera grid as the Camera Schedule), `schedule columns <job> cable --print "Cable Tag,From,To,Length" [--order ...] [--sort From] [--desc] [--reset]` (what it prints, saved in the job; `patching` too, Tag always prints; Excel follows the same order, every column kept, the unprinted ones last), `schedule set <job> termination --row "Exterior door 1" --col Port --value "Reader 1"` (moves a door on its panel, same refusals as `panel port`; a blank value puts Plot's port back) |
| Schedule cells and Excel | `schedule set <job> cable --row C-1-01 --col Location --value "Corridor 104"` (or `--reset`) types one white cell as the grid does; `schedule export <job> cable [--out cable.xlsx]` writes the desk's Export and keeps the copy the next import compares against; `schedule import <job> cable --file cable.xlsx [--keep plot\|excel] [--dry-run]` brings it back (see below) |
| Your own tables | `table list`, `table add <job> --title "Owner Equipment" [--section G] [--columns "Tag,Description"] [--file owner.xlsx]` (a new Sheet holding the table; a file's header row names the columns), `table columns <job> <table> [--add] [--rename Old=New] [--remove] [--move Qty --before Notes] [--title]`, `table rows <job> <table> [--add '[["OE-1","TV"]]'] [--row 3 --col Room --value 104] [--delete 3,4] [--insert 2] [--clear]`, `table import <job> <table> --file owner.xlsx [--keep plot\|excel]`, `table export`. A table is named by its id (`t1`), title or Sheet; it prints in the schedule style and runs on to more Sheets; what prints is `schedule columns <job> custom:t1 --print ... --sort ...` |
| The job's Excel | `patching apply <job> [--keep plot\|excel] [--block TAG=Block ...]` applies the Patching Schedule workbook beside the PLT, as the desk's Apply does (see below) |
| Front of the set | `front show`, `front add`, `front set`, `front combine`, `front legend`, `front abbreviation`, `front revision`, `front rfi` (a Pending RFI Log row: `--gc 112 --se 7 --description "..."`, `--edit 1`, `--delete 1`) |
| Panels (Section H) | `panel list`, `panel show`, `panel set`, `panel assign`; a door's Panel field is also `device set --panel ACP-1-01`. Hand changes that stick: `panel port <job> CR-1-02 --board B --port "Reader 1"` (or `--plot`), `panel supply <job> ACP-1-01 LPS1 --model FPO250-M8` (or `--plot`), `panel board <job> ACP-1-01 --hide C`, `--show C` or `--add MR52`. Each reply has `landsOn`, `moved` (doors Plot moved out of the way) and the panel's `findings` |
| Pages (see them) | `page list` (every page: kind, recipe and key, generated, hand work, printed), `page show <job> C01` (its items with Refs and sources), `page render <job> C01 [--png f.png] [--pdf f.pdf] [--dpi 100] [--crop x,y,w,h]` (the page as Issue prints it) |
| Anything else | `actions` lists every desk action with its fields; `act <job> --action '<json>'` applies any of them (cable runs and equipment: `addEquipment`, `landRun`, `setRunLabel`, …) |

Every write goes through the desk's own action door (`applyAction`), so a command can do nothing the desk cannot, and each command is **one undo step**. Inside `act` JSON use ids (`plot device list` shows them); everywhere else use the names on the drawing.

Names the first-wave commands take: a closet by its name (`MDF`, `"IDF 2"`, or `"IDF 1, Gym"` on a campus); a backbone by `--from`/`--to` closets (`--number 2` for a second one between the same two); a pathway or match line by its Sheet and number (`B01/2`); a panel by its ACP tag. `plot device list` shows each Device's `closet` and why (`override`, `floor`, `nearest`). `plot actions` follows the `PlotAction` union itself, so a new action appears there the day it is added; `test/agent-cli-catalog.test.ts` fails if one is missing.

## See a page

Plot draws most of the set itself (riser, wall and panel layouts, schedules, detail Sheets, the front). Three commands let you see it without printing the whole set:

- `plot page list <job>`: every page with `kind` (`riser`, `wallLayout`, `panelType`, `boardSchedule`, `enclosureSchedule`, `schedule`, `patching`, `detail`, `cover`, `legend`, `drawingList`, `floorPlan`, `drawing`), the `recipe` and `key` Plot draws it from (`riser:1`, `wall:<closet id>`, `panelType:<ACP device id>`, `schedule:access:1`, `detail:door:1`; null on a page you draw; a page keeps its key when its number changes, so his notes and typed title go with what it shows), `generated`, `handWork` (`"2 Shapes"`, `"3 Notes"`, `"1 Marker"`, `"typed title"`) and `printed` (Issue prints it).
- `plot page show <job> C01`: the page's items, each with its Ref (`device:<id>`, `closet:<id>`, `backbone:<id>`, `typical:<id>`, `riser/group/<key>`, `wall/<closet>/<box>`) and `source`, the command that changes it. A riser lists each group with its Devices, closets and backbones; a wall layout each box and the Devices that land on it; a panel page `panel show` for each panel of the type; a detail Sheet its Typicals and the Devices on each; a schedule page its header and rows, each with its Devices; a plan its Devices, pathways and notes.
- `plot page render <job> C01`: draws that one page with Issue's own code, so it matches the issued PDF's page (same title block, "Sheet in Set 6 of 19" and all). It writes `C01.png` in the current folder unless you name a file with `--png`; `--pdf file.pdf` writes the one-page PDF too (or alone). `--dpi` is 36 to 300 (100 by default: an Arch D page is 3600 x 2400 px); `--crop 2,3,10,8` draws only that box, inches from the paper's top left corner, to read small words. The PNG is pdf.js in Chromium, as a PDF reader shows it. Then read the PNG.
- `plot override list <job> [--page C01] [--unused]`: his hand changes to pages Plot draws, from one store keyed `<recipe>/<item>/<prop>`: a dragged riser label (`riser/group/<group key>/offset`), a Legend row hidden or added (`legend/symbol/<block id>/hidden`, true hidden, false shown with none placed), a wall layout box (`wall/<closet key>/<slot>/model|byOthers|hidden|offset`, and `wall/<closet key>/add#<n>/box` for a box he added), and a panel change (`panel/door/<ACP id>/<door id>/port` = `{ board, port }`, `panel/supply/<ACP id>/<LPS1>/model`, `panel/board/<ACP id>/<letter>/hidden`, `panel/board/<ACP id>/added` = models). Each row has `words`, `pages`, `used` (false when its item is gone), `value`, `by` and `at`. `plot override clear <job> <key>...` (or `--page C01`, `--unused`, `--all`) puts Plot's value back in one undo step.
- `plot gear list <job> [MDF]` shows every box Plot hangs on a closet's wall and in its rack. Change one box with `plot gear set <job> MDF UPS-1 --model UPS3000` (a catalog id or part number from `gear catalog`, or a part number Plot does not know, drawn as a plain box at the size of Plot's pick unless you give `--units 3` in the rack or `--size 12x16` (inches) on the plywood, with `--maker Eaton --description "UPS 1500VA"`; same kind only), `--by others|edc|plot`, `--offset 6,-2` (inches right and down on the plywood; rack boxes sit by rack unit and do not move). `plot gear add <job> MDF FE` adds a catalog box (rack gear into the rack, the rest on the wall) with the next free tag (FE-2); `gear hide <job> MDF NVR-1` takes one of Plot's boxes off (`--show` brings it back; hiding an added box removes it); `gear reset <job> MDF [UPS-1]` puts Plot's choices back. A box that is a Device on the plan or part of a panel (ACP-1-01, its LPS and DPS, a switch on the plan) takes only `--by` and `--offset`: change it on the plan. The rack frame's size is `closet wall --rack`. G02's drawing, key, current table and rack, and G01's Enclosure Schedule (a wall enclosure by others or added says so in Notes) all read the result, and `page render G02` shows it.

Lock a page Plot draws so it keeps its drawing while the job changes (slice 13, `docs/ui/ux-architecture/page-states.md`): `plot page lock <job> C01 [--revision 1]` (or `--all`); it prints as locked. `page list` and `page show` give `state` (`live`, `locked` with `lockedAt`, `lockedFor` and `outOfDate`, or `detached`). `plot page compare <job> C01` says whether the job moved on and each changed area with its box (a riser group, closet or backbone; on other pages a box with its words or a table row), new or gone, plus `goneWords`; `plot page update <job> C01` (or `--all`) takes Plot's drawing now and keeps hand changes; `plot page detach <job> C01` turns a riser, wall, panel, schedule or detail page into plain Shapes, grouped per item, one way.

A wall or panel layout you draw yourself (`plot hand-gear new|add|move|list`) feeds the set: its enclosures list on G01's Enclosure Schedule, and `plot hand-gear closet <job> G07 --closet MDF` ties it to a closet, so G01 lists them under that closet and the riser's closet box shows its racks, boxes and panels. `--closet none` unties it; untied, G01 lists them under the layout's own page and the riser leaves them out.

Check a generated page: `page render`, read the picture, and `page show` to find the Device or closet behind what looks wrong; fix it on the model (`device set`, `closet edit`, `riser backbone edit`), never by drawing over the page.

## The desk and the command line together

- When the job is open in the desk with nothing unsaved, the desk picks up each command within about two seconds, shows "Outside edit: …", and adds it to History, so **Ctrl+Z in the desk takes back an agent's step**.
- If Isaiah has an edit waiting to save, his save stops and asks (keep his as a copy, or load the saved job). Nothing is written over.
- `plot undo` refuses once the desk has saved over a command-line step; undo it in the desk instead.

## Speed

Each `plot` command starts Node and reads the whole PLT. `bin/plot.mjs` keeps Plot's TypeScript with its types stripped in the system temp folder (`plot-ts-cache-<node version>`), so a command takes about 0.7 s, not 1.8 s; the first run after an edit strips that file again (`PLOT_TS_CACHE=0` turns it off). Build a job in few commands: `device add` takes several `--at`, or `--from` a JSON list or CSV file, as one undo step, and `plot act` takes several actions in one step.

## Recipes

```sh
plot job new "Maple School" --name "Maple Street School" --systems "Access Control and Video Surveillance" --job-number 24-118   # A01-A03 front Sheets and B01, as the desk's New Project; --systems and --job-number are optional, as in its dialog
plot sheet add "Maple School" --section B --name "Second Floor" --floor 2
plot device add "Maple School" --block C --sheet B01 --at 12,8 --location Lobby --model CD43   # gets N1 and A1 from its Block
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
```

`sheet plan` replies with `plan.box` (where the page sits, Viewport inches), `plan.pointIn` and `plan.drawingScale`. A spot on the PDF page (points from its top left, as PyMuPDF gives them) is at `box.x + px * pointIn`, `box.y + py * pointIn` on the Sheet; place Devices there. A page with no printed scale: `--printed "1/8\" = 1'-0\""`, or `--fit` and then `plot sheet scale <job> B01 --from x,y --to x,y --length "240'" --snap "3/32\" = 1'-0\""`.

```sh
plot closet add "Oak Ridge" --floor 1 --room 1-05                   # MDF
plot closet add "Oak Ridge" --floor 2 --room 2-05                   # IDF 1, with its backbone
plot closet spot "Oak Ridge" MDF --sheet B01 --at 26.1,8.0          # the "MDF (1-05)" tag, centered there
plot device add "Oak Ridge" --block C --sheet B01 --at 9.27,10.6 --location Corridor   # N1, A1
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
