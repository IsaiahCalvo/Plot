# Proof: HALO 3C added with the plot-new-system skill

Task: "Add the HALO 3C vape and air-quality sensor (IPVideo / Motorola Solutions) to Plot and make a typical for it." Run 2026-10-02 by a fresh agent, using only `node bin/plot.mjs`, the skill scripts, and the docs they name. No source under `src/` or the skill scripts was changed.

Folders: `PLOT_JOBS_ROOT=/tmp/claude-0/agent-native/halo/jobs`, `PLOT_VENDOR_ART=/tmp/claude-0/agent-native/halo/art`, downloads `/tmp/claude-0/agent-native/halo/dl`, work `/tmp/claude-0/agent-native/halo/work`.

## Log

1. Read `plot-new-system/SKILL.md`, `plot/SKILL.md`, `visual-check.md`, `docs/agents/plot-for-agents.md`, `docs/reference/products/README.md`, `halo.md`. halo.md already had the 3C row but said relay terminals were "not published" and the install guide did not download.
2. `fetch_doc.sh <Avigilon 3C datasheet> $DL/halo`: OK, 4 pages. Page 2 specs, page 3 outline dimensions.
3. `fetch_doc.sh <Milestone-hosted install guide>`: replied `"ok": true, "type": "application/javascript"`. The file is an HTML page, not a PDF.
4. Tried the second Milestone URL and a reseller quick start (networkwebcams.co.uk): HTML again, then curl 403.
5. Plain `curl` of halodetect.com pages: captcha page (Incapsula / sgcaptcha).
6. Web search found `HALO-Installation-and-Placement-Guide-en-v2.pdf` on halodetect.com. `fetch_doc.sh` got it: 48 pages, rev 2 2025-11-06.
7. `pdf_pages.py --render` pages 18, 26, 30, 31: back view (jacks IN and OUT, terminal block), install steps, the 3C relay, and the printed terminal block with its LOAD diagram (page 31 = maker.png).
8. Datasheet page 3: `get_drawings` shows only table rules; the outline drawing is one raster image. Guide pages 18-19 are raster too. No Visio stencil found by search. Stencil step skipped: the part is drawn from its published size.
9. `plot typical new --help`: kinds are door, camera, intercom, misc, av, network. `plot spec presets`: no sensor preset except `Library lib-misc-m5` (Verkada SV23 vape sensor, context `sensor`).
10. `plot spec preset "Library lib-misc-m5" --out m5.json`: OK.
11. Wrote `halo3c.json`: IN and OUT RJ45 (data), then the 8-screw block as printed (GROUND source-, +5VDC OUT source+, INPUT (B)/(A) signal, RELAY (B) relayNC, RELAY (A) relayC, RS-485 (B)/(A) signal). Size 5.80 × 2.07 × 5.80 in.
12. `plot part check halo3c.json`: pass, no problems, no advice.
13. `plot part save halo3c.json --name "HALO 3C"`: saved `halo-3c` v1.
14. Built `spec.json` from M5 with a script: swapped SNS, dropped Verkada's machine screws, ceiling 8 ft, new notes.
15. `plot spec check spec.json`: pass. Advice only: cable PC has no legend code (patch cord, expected).
16. `plot spec render spec.json --png`: rendered. Title still read "Type M5"; set `title` in the spec too.
17. `plot job new "HALO Test"`: OK.
18. `plot typical new "HALO Test" --kind misc --wiring spec.json --subtitle "..."`: added as **M1** (not M8). Label "Add Typical M1, then 1 more edit".
19. `plot check "HALO Test" M1`: pass, no findings, 0 crossings.
20. `plot typical show`: `notes: []`, `defaultCable: "TBD"`. The spec's five notes were dropped.
21. `plot typical edit "HALO Test" M1 --default-cable A1 --note ...` ×5: OK, one step.
22. `plot typical render "HALO Test" M1 --png out/render.png`: notes now print, without their numbers.
23. `plot typical save-to-library "HALO Test" M1`: saved, v1.
24. `plot stencil list halo`: no looks. Expected (no stencil).
25. Updated `docs/reference/products/halo.md` with the terminal block, jacks, mounting, ratings and page numbers.
26. Step 5 skipped: this agent has no Agent tool to start a fresh reviewer. Render and maker page left at `/tmp/claude-0/agent-native/halo/out/render.png` and `maker.png`. My own look (not independent) is under Snags 12-15.

## Result

Facts file updated; library part `halo-3c`; typical M1 in the throwaway job and in the jobs-root EDC library; `plot check` passes. No stencil (no vector art published).

## Snags

1. **fetch_doc.sh reports success on an HTML page.** Milestone's guide URL returned HTML; the script printed `"ok": true, "type": "application/javascript"`. Expected `ok: false` when the file is not a PDF.
2. **Blocked downloads.** Milestone (HTML wall), networkwebcams.co.uk (403), halodetect.com pages and the placement guide (captcha). A human with a browser would be needed if search had not found the v2 guide URL.
3. **Bash isolation blocked the skill's own setup.** `S=.../scripts; bash $S/fetch_doc.sh` and any command with `cd` to the work folder were refused by the worktree guard. Every call had to spell out full paths, one command per call, and JSON edits went through a script file.
4. **No vector art anywhere.** Both PDFs hold the drawings as raster images, so `pdf_stencil.py` had nothing to lift. The skill's "photos only" path applied. The sensor draws as a generic trapezoid.
5. **No sensor preset in the normal list.** The only sensor wiring is `Library lib-misc-m5` (Verkada). The skill names door presets only. I had to guess that kind `misc` + context `sensor` was right; `typical new --help` does not list `sensor`.
6. **Datasheet sizes disagree.** Spec table 5.5 × 2 in; outline drawing 5.80 × 2.07 in. I used the drawing. Relay rating disagrees too: 48 VDC 1 A (datasheet) vs 500 mA (guide).
7. **Relay roles are a guess.** The 3C relay is a two-wire normally closed loop, RELAY (A) and RELAY (B). Plot's roles need a common plus NC, so I called A the common. The maker does not say.
8. **No way to say PoE draw.** The guide says to give `drawMa` for anything powered; the sensor is PoE Class 3, 11 W. `part check` did not ask, and there is no field for PoE class or watts.
9. **No way to say which jack the patch cord plugs into.** `plugTo` takes a part, not a terminal, so the drawing cannot show the cord in IN rather than OUT.
10. **Sensor terminals never draw.** The wiring box shows one blank jack. IN, OUT and the 8-screw block (with `terminalBlocks: true`) are not printed anywhere in the SVG. Expected terminal names as printed, per the fidelity rules.
11. **The spec's notes were dropped by `typical new --wiring`.** `typical show` gave `notes: []` and `defaultCable: "TBD"`. Re-added with `typical edit --note`, which loses the "1." numbering the spec had.
12. **Code chosen silently.** Spec code M8 became M1 (next free in an empty job). Fine, but the spec `title` must also be edited by hand or the preview says "M5".
13. **Hard-lid view overlap (self look).** The "Ceiling Framing" bracket line crosses the words "Finished Ceiling". `plot check` reported 0 conflicts.
14. **Grid view (self look).** The sensor hangs under a gap between two tiles, and the callout says "Mount Plate (with sensor)" from the Verkada layout. HALO mounts through a 3/4 in hole in a tile.
15. **Cable label stays "VS-yy-zz"** from the Verkada typical; I do not know if that is EDC's label for HALO.
16. **No independent reviewer.** No Agent tool in this session, so step 5 could not run. A human or another session must do the visual check.

## Decisions for Isaiah

- The maker says use shielded cable (STP); I kept plain CAT 6 on A1 per your rule. I recommend A1 unless the job spec asks for shielded.
- I left the relay and input unwired. I recommend that unless a job ties HALO to an access panel or bell.
