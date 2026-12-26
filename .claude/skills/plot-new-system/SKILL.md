---
name: plot-new-system
description: Bring a product line Plot does not have yet into Plot on your own (a new access power supply, lock, booster, speaker, camera line). Research the maker's documents, lift a stencil from the maker's drawings, define the parts with terminal roles, generate the typical, and pass the circuit checker and an independent visual check. Use when asked to "use a new system", "add <maker> <product>", or "make a typical for <product>".
---

# Plot: add a new system

The everyday command line is in `.claude/skills/plot/SKILL.md`; the rules are in `docs/agents/plot-for-agents.md`. Read both first. This skill adds a whole product line, end to end, with no human in the loop unless a step below says **ask**.

## 0. Folders and how to run the commands

Run every command from the repo root, as one plain command, with full paths: no `cd`, no shell variables (`S=...`, `$DL`), no aliases, no heredocs and no `$(( ))`. Sandboxed agents are refused all of those. Type these folders out each time:

- a jobs folder (a throwaway one, or the job Isaiah named): pass `--root <jobs folder>` to `node bin/plot.mjs`;
- the art folder: the repo's `vendor-art/` (Plot reads it when `PLOT_VENDOR_ART` is unset); pass it as `--out-dir` to the stencil scripts;
- a downloads folder outside the repo for the makers' PDFs, web manuals and Visio files.

The scripts are in `.claude/skills/plot-new-system/scripts/`. Where a later step writes `$S/`, type that folder; where it writes `plot`, type `node bin/plot.mjs`; where it writes `$DL` or `$PLOT_VENDOR_ART`, type the folder. The PDF scripts need PyMuPDF: `pip install pymupdf`.

The finished bundles (`<maker>.json`) live in the private repo's `vendor-art/` folder, for EDC's own drawings (Isaiah, 2026-10-02). PDFs, web manuals, Visio files and previews stay in the downloads folder, outside the repo. Besides the bundles, only facts with sources (sizes, terminal names, ratings, page numbers) go in the repo.

## 1. Research the hardware

1. Find what EDC would install: the maker's current models for the job (product pages, datasheets, installation manuals). Read `docs/reference/products/README.md` and the maker's file there if it exists.
2. Download the install manual and datasheet: `bash .claude/skills/plot-new-system/scripts/fetch_doc.sh <url> <downloads>/<maker>`. It prints each page's vector and text counts. When it says `"ok": false` because the link gave a web page (a login or a robot check), find another link or download it by hand.
   - When the quick-start link 403s, try the maker's install guide, often named `<model>-install-guide.pdf` beside it, and a web search for "<maker> <model> installation guide pdf".
   - When the manual is a web site, not a PDF (Algo's docs.algosolutions.com, other document360 or help-center pages): `python3 .claude/skills/plot-new-system/scripts/fetch_html_doc.py <url> <downloads>/<maker> --name <model>`. It saves the page's text with its headings as `<model>.md` and its pictures (wiring diagrams, terminal photos) in `<model>-images/`. Read the text, look at the pictures.
3. Find the pages that matter: `python3 .claude/skills/plot-new-system/scripts/pdf_pages.py <pdf> --render <page> <downloads>/page.png` and look; `--words <page>` gives every printed word with its box.
4. Write down, with the page each came from: real size (w, h, d in inches), mounting and height, every terminal **as printed** and what it does, supply ratings (volts, amps per output), current draw of each powered device, the maker's wiring diagram page, any jumper or DIP setting.
5. Save those facts as `docs/reference/products/<maker>.md` (the same table style as the other files there). Mark anything not published as **not published**, never guessed.

## 2. Lift the stencil from the maker's drawings

Pick the first that works:

- **Visio stencil from the maker** (VisioCafe, the maker's site): `bash .claude/skills/plot-new-system/scripts/visio_stencil.sh <downloads>/<maker> <art folder> <maker>` (needs Inkscape and libvisio-tools; `--install` tries apt). See `docs/ui/build-v3/stencils/vendor-import.md`.
- **Vector dimension drawing in a PDF** (most datasheets): find one view's box with `pdf_pages.py --render <page> <png> --clip x0,y0,x1,y1`. Take the whole view with a little margin; dimension marks inside the clip are fine. Then
  `python3 .claude/skills/plot-new-system/scripts/pdf_stencil.py --pdf <pdf> --page N --clip x0,y0,x1,y1 --out-dir <art folder> --maker <maker> --maker-name "<Maker>" --license "<terms in short>" --source <url> --look <look> --model <MODEL> --name "<name>" --kind <kind> --view front --width-in W --height-in H --drop-dims --drop-text-shapes`.
  Repeat per view (side, top) with the same `--look`; each view keeps its own page, clip and note.
  - `--drop-dims` drops the dimension marks: dimension, extension and leader lines, arrowheads, centerlines (dash-dot, or thin lines through a hole's center), center marks, and small glyphs such as a diameter sign beside a dimension number. It keeps the heavy outline and thin lines that end on the product's own edges.
  - Give the published size this view shows. A side view's width is the depth: pass `--width-in D` or only `--height-in`. When the width and height you pass do not fit the drawn view's shape (off by more than 3 %), the script stops and says so: pass only the size that matches this view, or set `--size-box` around the part that size covers.
  - Self-check of the script: `python3 .claude/skills/plot-new-system/scripts/test_pdf_stencil.py` prints `ok`.
- **Photos only**: no stencil; the part is drawn from its published size. Say so in the report.

Then `node .claude/skills/plot-new-system/scripts/check_bundle.ts <art folder>/<maker>.json` and `PLOT_VENDOR_ART=<art folder> node bin/plot.mjs stencil list <maker>`. **Look** at the preview PNG beside the maker's page (`<maker>--<look>--<view>.png` in the art folder): same outline, size matches the published size within 3 %, no dimension lines, arrows, centerlines or lettering left. If a mark is left, tighten the clip around the view or use `--size-box`, and say which mark in the report. A part uses the look with `"art": "vendor:<maker>/<MODEL>:front"` where the generator draws product art (rack items, access points); door and camera wiring boxes do not draw it yet.

## 3. Define the parts

1. Start from `$S/part-template.json` or a close library part (`plot library list`, `plot part show <id> --out p.json`).
2. One terminal per printed terminal, `name` as printed (`text` when the printed words repeat; `text: ""` when the screw is unmarked, like Bogen's two MUSIC MUTE screws, and `strip` on the first screw of a group prints the one label over them all), a `jack` for a socket (`rj45`, `rj11`, `barrel`, `xlr`, `3.5mm`, `n`, `hdmi`, `cord`; `part check` stops any other value), and a `role` from the manual: `source+`/`source-` a supply's outputs, `power+`/`power-`/`power~` a device's inputs, `mains`, `signal`, `data`, `relayC`/`relayNO`/`relayNC` with `contact` naming the set, `ground`, `battery+`/`battery-` a supply's BAT terminals and the battery's own, `audioOut`/`audioIn` which way audio flows (line out and 70 V output drive; line in, TEL BAL and a speaker tap listen; a mute input stays `signal`), `videoOut`/`videoIn` which way video flows (an HDMI out drives, an HDMI in listens). Wiring the maker does inside the box goes in `factoryWiring` (`[{ "from": "<terminal>", "to": "<terminal>" }]`), never in spec `jumpers`. Give `drawMa` for anything powered from DC, and `poe: { "class": 3, "watts": 11 }` for anything powered over its RJ45 (from the datasheet). Give `ratings` too: volts in and their kind, watts, each power output with its volts and mA, ports, doors, storage, whatever the sheet prints, with `sheet` and `pages` saying where (the names are in `docs/agents/plot-for-agents.md`, Fidelity rules). Leave out what it does not print. A plug-in device with more than one jack, or a printed screw block (`terminalBlocks: true`), prints every jack and screw by name in its wiring box.
3. A unit that lies flat on a rack shelf takes `"onShelf": "flat"`, so the rack elevation shows its w × d face.
4. `plot part check p.json` until it passes, then `plot part save p.json --name "<Maker> <Model>"`.

## 4. Generate the typical

1. Start from the closest shipped wiring, then `plot spec preset "<name>" --out spec.json`. `plot spec presets <word>` lists only the wirings whose name or parts have the word (the full list is 140+ rows, mostly cameras).

   | What | Start from |
   |---|---|
   | Strike | `Door A5` |
   | Maglock | `Door B4` |
   | Verkada intercom at the door | `Library lib-door-a9` |
   | Electrified lock through a hinge | `Door A1` |
   | Ceiling PoE sensor (vape, air quality) | `Sensor M5` (`--kind misc`, context `sensor`) |

   Each entry's `kind` is the `--kind` for `plot typical new`. A cord into one jack of several names it: `"plugTo": "SNS:IN"`. A sensor's words on the views come from the context: `sensorCallout`, `holeIn`, `holeCallout`, `ceilingCallout`, `cableCallout`.
2. Door typicals never draw the lock power supply or the access control panel (Isaiah, 2026-10-02). L4 ends in its words, "To Lock Power Supply" (AMAG, Mercury, Lenel, Genetec with Altronix) or "To Access Control Panel" (Verkada). Give L4 `homeTerminals` by colour (`{"Red": "OUTPUT 1 NC", "Black": "OUTPUT 1 COM"}`) and `homeRatings` for the output's rating; the landings print beside the home words unless the notes already list them. Do not add the supply as a part on a door typical. Supply cabinets show only on wall layouts and risers. Devices at the door go in as parts.
3. Put the new parts in, wire them as the maker's diagram shows and as Isaiah's cabling rules say (`docs/agents/plot-for-agents.md`): cable codes from `docs/spec/v2/cable-codes.md`, `homeRoles` on every home run that carries power, `homeRatings` where a supply port is rated, `fireRelease` when the lock drops on a fire alarm.
4. `plot spec check spec.json`: fix every `lint` error and every circuit finding. Read the finding's `steps`. Do not except a finding unless the maker's manual says the circuit is meant that way; then put the reason in `circuitExceptions`.
5. `plot spec render spec.json --out t.svg --png t.png` and look at it.
6. Into the job: `plot typical new <job> --kind <kind> --wiring spec.json --subtitle "…" --ingress "…" --egress "…" --fireAlarm "…"`, then `plot check <job> <code>` and `plot typical save-to-library <job> <code>`. The subtitle prints on the render's title.
7. A Block for the device, so it can go on a floor plan and the Schedule: `plot block find <job> "<what it is>"` (every job has SPK, AMP and PA for paging). None fits: `plot block add <job> --name PA --figure equipment --category Paging --typical <code>` (figures: speaker, equipment, camera, cardReader, door, contact, motion, button, acp, intercom, switch, wap). The name is the tag prefix, so Devices read PA-1-01. Then `plot device add <job> --block PA`.
8. Every field cable (a home run EDC pulls) needs a code from `docs/spec/v2/cable-codes.md`; `spec check` stops one without. Cords in a rack take `inRack: true` and no code; `spec check` lists them as "no code".

## 5. Independent visual check

Hand the render PNG and the maker's wiring-diagram page render to a reviewer that did not build the typical (a fresh subagent), with `$S/visual-check.md` as its brief. Fix what it finds, re-render, and repeat until it finds nothing. Keep its last reply for the report.

## 6. Report

List what you added (facts file, stencil looks, library parts, the typical), the checker result, the reviewer's verdict, and **every step that needed a human** (a blocked download, a login, a missing tool, a decision only Isaiah can make). Ask Isaiah one sentence per open decision, with your recommendation.
