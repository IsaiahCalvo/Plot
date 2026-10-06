---
name: plot
description: Add, revise, move and check things in a Plot job (Eastern DataComm shop drawings): Devices, Sheets, Typicals, cables and wiring, through the `plot` command line. Use when asked to change a .plt job, place or move devices, set a device's Typical or cable, edit a Typical's wiring, or run the circuit checker.
---

# Plot: everyday job edits

Read `docs/agents/plot-for-agents.md` first: the model, every command, the fidelity rules, Isaiah's cabling rules and the writing rules. This file is the short loop.

## Set up

```sh
cd <Plot repo>
export PLOT_JOBS_ROOT=<jobs folder>   # a throwaway folder unless Isaiah names a real job
alias plot="node bin/plot.mjs"        # or: npm run plot --
plot jobs
```

No app needs to be open: `plot` edits the job files headless. If the app has the job open, it shows each write live as "Outside edit: …". Optionally, if the app is running and Isaiah has the job open, also `export PLOT_URL=http://127.0.0.1:5173`: commands then run in the app's server and the desk shows each step as "Outside edit: …" with Ctrl+Z.

## The loop

1. **Look before you write.** `plot job show <job>`, `plot sheet list <job>`, `plot device list <job> [--sheet B01]`, `plot typical show <job> <code>`. Name things the way the drawing does: Sheet `B01`, Device `C-1-01`, Typical `A1`, Block `CR`, cable `L4`.
2. **Write one step at a time.** Each command is one undo step and replies with `label` and `changes`. Read them: if `changes` is not what you meant, `plot undo <job>`. A flag a command does not take is refused with the list it does take; `plot <command> --help` prints the usage.
3. **Try first when unsure:** add `--dry-run`.
4. **Check typicals after any wiring change:** `plot check <job>`. Fix every open finding; read its `steps` to see the path. Crossings and moved heights are advice for the visual check, not failures.
5. **Look at the result:** `plot typical render <job> <code> --out x.svg --png x.png` for one Typical, or `plot page render <job> C01 --png c01.png` for any page as Issue prints it (`--crop x,y,w,h` in inches to read small words), then read the PNG. `plot page list <job>` names every page; `plot page show <job> C01` lists what is on it with Refs (each riser group with its Devices). A page with `state: "locked"` prints as it was locked: `page update` before you judge it, or `page compare` to see what moved.

## Which command

- A whole job from nothing: follow "A whole job, start to finish" in `docs/agents/plot-for-agents.md`.
- A job from an old set (a PDF): follow "Rebuild an existing set (AI-pointed)" in `docs/agents/plot-for-agents.md`. Read each page with `plot plan text <set.pdf> --page N` (words and spots; `--find "^C-\d"`; `--job <job> --sheet B01` puts each spot on that Sheet, lined up by the room names; `--strokes` adds lines, solid shapes and pictures), place Devices from their tags with `device add --from`, bring schedule cells in with `schedule import <job> patching --file ports.csv`, and check each page with `page render --pdf` against the old one. `node scripts/agent-rebuild-proof.mjs` walks it on the Sample School.
- Floor plan: `plot sheet plan <job> B01 --file /full/path/plans.pdf --page 1` puts the page at the largest standard scale that fits (the PDF's printed scale, or `--printed "1/8\" = 1'-0\""`). Its reply's `plan.box` and `plan.pointIn` turn a spot on the PDF into Sheet inches. No printed scale: `--fit`, then `plot sheet scale <job> B01 --from x,y --to x,y --length "240'"`.
- Notes and Layers: `plot sheet notes <job> B01 --list | --add "words" | --edit 3 --text "words" | --delete 3 | --marker 3 --at x,y`; `plot sheet layer <job> B01 Coverage --show`. A note can say `See {sheet:riser}` (also `{sheet:legend}`, `{sheet:typical:A1}`, `{sheet:wall:MDF}`, `{sheets:L}`) and prints the page's number now; `plot sheet notes <job> --make-live [--dry-run]` turns typed numbers like "See C01" into those when Plot is sure, and lists the unsure ones with their choices.
- Wireless locks and radios: a gateway Block (`block add --name GW --figure gateway --typical M4`), locks with `--typical C1`, radios with M8 or M9. `plot device range <job> GW-1-01 --reach 200`, `device range <job> PTP-1-01 --aim PTP-1-02`; with no flags it shows the coverage and the locks out of reach. Coverage needs a scaled plan.
- Place a Device: `plot device add <job> --block C --sheet B01 --at 12,8 [--location Lobby --typical A1 --cable A1]`. A Verkada camera Block goes by its model: `--block CD53` (the Block is "Verkada CD53"). The LENS IP head end Block carries no Typical: give it `--typical X7` (X7 to X9). The ATS Block takes X8 by itself. No `--sheet`: it goes on the Schedule only.
- A new job (`plot job new <folder> --name ... [--systems ...] [--job-number ...]`, the New Project dialog's three fields) has A01 Cover, A02 Legend, A03 Drawing List and B01, as the desk makes it. Its Blocks carry EDC defaults: a C gets N1 and A1, a CR (the door) A6 and L, an IC A9, a WAP W1. The library Typical comes into the job with its first Device.
- Many at once, one undo step (each command costs about 0.7 s, so batch): `--at 6,3 --at 9,3 --at 12,3` drops one Device at each spot with the same flags; `--from devices.json` takes a list of rows, each with the flags (`[{"block":"C","sheet":"B01","at":"12,8","location":"Lobby"}]`), or `--from spots.csv` with a header of flag names. One bad row writes nothing.
- Move: `plot device move <job> C-1-01 --by 2,0` or `--to 14,8`. Place an unplaced one: `--to x,y --sheet B01`. Move to another floor plan as the same Device (tag, IP, MAC, cable and landing kept, one undo step): `plot device move <job> C-1-05 --sheet B03 [--to x,y]`. Never Cut and Paste across floors for that: a paste makes a new Device.
- Facts, Typical, cable, patching: `plot device set <job> C-1-01 [--description --location --model --mountHeight --door --hardware --panel --zone --fireRelease --surface --ceilingType --wallType --exitSupply --closet --tag --typical --cable --switch --switchPort --patchPanelPort --vlan --ip --subnetMask --gateway --mac]`. `--typical A7` with a library code the job lacks copies it in. A paging speaker needs `--zone`.
- Typical from the EDC library: `plot typical new <job> --from-library A1`. From a wiring file: `--kind door --wiring file.json`.
- Change wiring: `plot spec from <job> A1 --out a1.json` → edit → `plot spec check a1.json` → `plot typical wiring <job> A1 --wiring a1.json`. One landing or terminal: `plot typical terminal <job> A1 --edit '<json>'`.
- Typical words: `plot typical edit <job> A1 --subtitle … --ingress … --egress … --fireAlarm … --note …`.
- Closets: `plot closet add <job> --floor 2 [--room 2-14]` (MDF first, then IDF 1…; a new IDF gets a backbone to the MDF: CAT6 (A1) in one building, N1 fiber from another), `closet list|edit|delete`, `closet floor-rule <job> --floor 2 --closet "IDF 1"`, `closet wall <job> MDF --wall existing --network others --rack 18` (`--plot rack` or `--plot all` puts Plot's choice back), one box on a wall layout: `plot gear list <job> MDF`, `gear set <job> MDF UPS-1 --model UPS3000 | --by others | --offset 6,0` (a part not in the catalog: `--model 5PX1500RT2U --maker Eaton --units 3`), `gear add <job> MDF FE`, `gear hide <job> MDF NVR-1 [--show]`, `gear reset <job> MDF [UPS-1]` (`gear catalog` lists the models), `closet spot <job> MDF --sheet B01 --at x,y` (its tag on the plan), `closet land-all <job> [MDF]` (Land all: each waiting data cable on the closet's switch, "SW-MDF"; run it again after you add data Devices or give one a Typical). One Device: `plot device set <job> C-2-01 --closet MDF` (or `none`).
- Riser: `plot riser show <job>`, `riser main <job> "IDF 1"`, `riser backbone add|edit|remove <job> --from "IDF 1" --to MDF [--cables "N1, (2)A4"]`, `riser systems <job> --hide paging` / `--show all`. Campus: `plot sheet building <job> B03 --building Gym`.
- Pathways: `plot pathway add <job> --sheet B01 --kind conduit|homeRun|jHooks|tray --points "5,5 8,5 8,2" [--size 1" --to IDF-1 --spacing 4 --devices C-1-01]`, `pathway list|edit|delete` (name one `B01/1`; `pathway edit <job> B01/1 --devices none` empties it). A home run's last point is its closet end, so list the points from the far end to the closet. Tag bubble: `plot device tag <job> C-1-01 --at 0.4,-0.3` or `--back`. Match line: `plot matchline add <job> --sheet B01 --from 15,1 --to 15,10 --target B02`.
- Schedules: `plot schedule list <job>`, `plot schedule show <job> cable` (rows as JSON, plus the sync line), every schedule the job needs prints by itself once it has a row (camera on N01, Patching on D01); `plot schedule sheets <job> cable --off` takes one off the set and `schedule sheets <job> cable` puts it back; `plot schedule columns <job> cable --print "Cable Tag,From,To" [--sort From]` sets what it prints (Patching too; Excel follows that order). `plot schedule set <job> termination --row "Exterior door 1" --col Port --value "Reader 1"` moves a door on its panel, as `panel port` does. The Door Schedule prints as the Access Control Point Schedule (I), the Camera grid as the Camera Schedule (N).
- Every table's cells and Excel: `plot schedule list <job>` gives all 14 tables (Enclosure and Board too) with their key and white columns. `plot schedule set <job> cable --row C-1-01 --col Location --value "Corridor 104"` types one white cell; a gray one says why it takes no typing. `plot schedule export <job> cable --out cable.xlsx`, then `plot schedule import <job> cable --file cable.xlsx` (or a `.csv` with a header row) brings the edits back by key, one undo step; a cell changed on both sides stops until `--keep plot` or `--keep excel`.
- The job's Excel: when a write says "Your job Excel has edits Plot lacks", run `plot patching apply <job>` to take them, as the desk's Apply does. A cell changed in both stops it; run it again with `--keep plot` or `--keep excel`. A row it holds back under `review` comes in with `--block TAG=Block`. The applied workbook goes to the job's backups.
- Front of the set: `plot front add <job>`, `front show`, `front set <job> --jobNumber … --submittalNumber … --status "For Record"`, `front legend <job> C hide`, `front abbreviation <job> PTZ --meaning "Pan Tilt Zoom"`, `front combine <job> on`, `front revision <job> --description "Issued for Submittal" --by IC`, `front rfi <job> --gc 112 --se 7 --description "Ceiling height at the Gym doors"` (a Pending RFI Log row; `--edit 1`, `--delete 1`), `front attachment add <job> --title "Manufacturer cut sheets" [--file /full/path.pdf]` (an Attached row on the Drawing List, off the Sheet count; `edit <job> 1 --title …`, `delete <job> 1`). `sheet print <job> C02 --draft` prints one Sheet alone, marked DRAFT — NOT FOR CONSTRUCTION, and changes nothing. Title blocks read their revision rows from these issues: change one everywhere with `front revision <job> --edit 0 --description "…"`, take a Sheet out with `--edit 0 --leave-out B02`.
- Panels: `plot panel list|show <job> [ACP-1-01]`, `panel set <job> ACP-1-01 --model AC42`, `panel assign <job> D-1-02 --panel ACP-1-02` (or `device set D-1-02 --panel ACP-1-02`). Hand changes that stick (overrides store): `panel port <job> CR-1-02 --board B --port "Reader 1"` (`--plot` gives it back), `panel supply <job> ACP-1-01 LPS1 --model FPO250-M8`, `panel board <job> ACP-1-01 --hide C|--show C|--add MR52`; read the reply's `moved` and `findings` (a port another door already has is kept and reported).
- Anything the desk does that has no command: `plot actions <word>` to find it, then `plot act <job> --action '<json>'` (ids, not tags).
- Print the set: `plot job issue <job>`. Every page prints on the set's paper (Arch D unless the Project picks 11x17); `--paper 11x17` or `--paper arch-d` changes that pick for the whole set, as one undo step, then prints. Its `warnings` are every gap the desk's Issue lists (link problems, panel findings, Patching cells, set gaps, Typical numbers); clear the ones you can.

## Rules you must keep

- Terminals carry roles from the maker's sheet; never guess. `plot part check` and `plot spec check` say what is missing.
- Isaiah's cabling rules (REX four conductors, lock two, reader four or six, CAT 6 = A1, lock home run by system) override copying old drawings.
- Words written into a job follow `docs/ui/writing-rules.md`.
- Never write makers' art, PDFs or real jobs into the repo. Never push to `main`.

## When to stop and ask Isaiah

A fidelity difference from Schneider, a cabling choice the rules do not settle, deleting Sheets or Devices he did not name, or anything on a real job folder he did not point you at. Ask one sentence per decision, with your recommendation.
