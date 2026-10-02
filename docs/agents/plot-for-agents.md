# Plot for agents

How an AI agent works on Plot jobs: what a job holds, the `plot` command line, and the rules every drawing must keep. The skills `.claude/skills/plot/` (everyday edits) and `.claude/skills/plot-new-system/` (bring in a new product line) point here.

## Run it

- `node bin/plot.mjs <command> …` (or `npm run plot -- <command> …`). Examples below write `plot` for that. `plot help` lists every command; add `--help` to one for its usage.
- **Jobs root:** `PLOT_JOBS_ROOT`, or `--root <folder>`. Use a throwaway folder unless Isaiah asks for a real job. Never point a test at his OneDrive `Documents\Projects` folder.
- **Headless is the default.** No app needs to be open: without `PLOT_URL`, `plot` reads and writes the `.plt` files in the jobs root itself. If the app has that job open with nothing unsaved, it picks up each write within about two seconds and shows it as "Outside edit: …", one Ctrl+Z step (Isaiah, 2026-10-02).
- **With the app running** (optional) (`npm run dev`), set `PLOT_URL=http://127.0.0.1:5173` and every command runs inside the app's own server (`POST /api/agent/run`). Same commands, same replies.
- **Output is JSON.** A write replies with `label` (the step's name in History), `changes` (`added`, `removed`, `changed` by name) and the file `revision`. A mistake replies `{"ok": false, "error": "…", "usage": "…"}` and exit code 1, and writes nothing.
- `--dry-run` on any write shows the change without saving. `--label "words"` names the step.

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
| Jobs | `jobs`, `job new`, `job show`, `job issue` |
| Undo | `undo`, `redo`, `history` (command-line steps, kept in `.plot-history/` beside the PLT) |
| Sheets | `sheet list`, `sheet add`, `sheet duplicate`, `sheet delete`, `sheet title`, `sheet floor` |
| Blocks | `block list`, `block find`, `block add`, `block typical` |
| Devices | `device list`, `device add`, `device set`, `device move`, `device delete`, `device renumber` |
| Cable Types | `cable list`, `cable add`, `cable edit`, `cable delete` |
| Typicals | `typical list`, `typical show`, `typical new`, `typical edit`, `typical wiring`, `typical terminal`, `typical code`, `typical delete`, `typical render`, `typical save-to-library` |
| Mounting heights | `heights list` (each kind of part, its height, the Typicals that use it, and what Plot moved to keep ADA), `heights set <job> "card reader" 44 [--from floor\|frame\|ceiling]`, `heights reset <job> "card reader"` |
| Checks | `check` (every wired Typical in a job), `spec check` (a wiring file), `part check` |
| Wiring files | `spec presets`, `spec preset`, `spec from`, `spec render` |
| Library | `library list`, `part show`, `part save`, `stencil list` |
| Closets | `closet list`, `closet add`, `closet edit`, `closet delete`, `closet floor-rule`, `closet wall`, `sheet building`; a Device's own closet is `device set --closet "IDF 1"\|none` |
| Riser (Section C) | `riser show`, `riser main`, `riser backbone add`, `riser backbone edit`, `riser backbone remove`, `riser systems` |
| Plan extras | `pathway list`, `pathway add`, `pathway edit`, `pathway delete`, `device tag`, `matchline list`, `matchline add`, `matchline target` |
| Schedules | `schedule list`, `schedule show <access\|camera\|cable\|av\|bom\|door\|camera-grid>`, `schedule sheets` |
| Front of the set | `front show`, `front add`, `front set`, `front combine`, `front legend`, `front abbreviation`, `front revision` |
| Panels (Section H) | `panel list`, `panel show`, `panel set`, `panel assign`; a door's Panel field is also `device set --panel ACP-1-01` |
| Anything else | `actions` lists every desk action with its fields; `act <job> --action '<json>'` applies any of them (cable runs and equipment: `addEquipment`, `landRun`, `setRunLabel`, …) |

Every write goes through the desk's own action door (`applyAction`), so a command can do nothing the desk cannot, and each command is **one undo step**. Inside `act` JSON use ids (`plot device list` shows them); everywhere else use the names on the drawing.

Names the first-wave commands take: a closet by its name (`MDF`, `"IDF 2"`, or `"IDF 1, Gym"` on a campus); a backbone by `--from`/`--to` closets (`--number 2` for a second one between the same two); a pathway or match line by its Sheet and number (`B01/2`); a panel by its ACP tag. `plot device list` shows each Device's `closet` and why (`override`, `floor`, `nearest`). `plot actions` follows the `PlotAction` union itself, so a new action appears there the day it is added; `test/agent-cli-catalog.test.ts` fails if one is missing.

## The desk and the command line together

- When the job is open in the desk with nothing unsaved, the desk picks up each command within about two seconds, shows "Outside edit: …", and adds it to History, so **Ctrl+Z in the desk takes back an agent's step**.
- If Isaiah has an edit waiting to save, his save stops and asks (keep his as a copy, or load the saved job). Nothing is written over.
- `plot undo` refuses once the desk has saved over a command-line step; undo it in the desk instead.

## Recipes

```sh
plot job new "Maple School" --name "Maple Street School"   # A01-A03 front Sheets and B01, as the desk's New Project
plot sheet add "Maple School" --section B --name "Second Floor" --floor 2
plot device add "Maple School" --block C --sheet B01 --at 12,8 --location Lobby --model CD43   # gets N1 and A1 from its Block
plot device move "Maple School" C-1-01 --by 2,0
plot device set "Maple School" C-1-01 --ip 10.0.0.21 --switch IDF1-SW1 --switchPort 14
plot typical new "Maple School" --from-library A1
plot device set "Maple School" CR-1-01 --typical A1 --cable L
plot check "Maple School"
plot typical render "Maple School" A1 --out a1.svg --png a1.png
```

Change a Typical's wiring: `plot spec from <job> A1 --out a1.json`, edit the JSON, `plot spec check a1.json`, then `plot typical wiring <job> A1 --wiring a1.json`. One landing: `plot typical terminal <job> A1 --edit '{"op":"land","cable":"L4","conductor":0,"to":{"part":"ML","terminal":"Lock +"}}'`.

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
