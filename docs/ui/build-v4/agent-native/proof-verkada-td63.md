# Proof: Verkada TD63 keypad intercom, end to end with the skills

Task: "Add the Verkada TD63 keypad intercom to Plot and make a door typical for it." Done on 2026-10-02 by a fresh agent using only `node bin/plot.mjs`, the `plot-new-system` and `plot` skills, and the docs they name. No source under `src/` or the skill scripts was changed.

Folders: jobs `/tmp/claude-0/agent-native/verkada/jobs`, art `/tmp/claude-0/agent-native/verkada/art`, downloads `.../verkada/dl`, work `.../verkada/work`, PNGs `.../verkada/out`.

## Commands and outcomes

1. Read both skills, `docs/agents/plot-for-agents.md`, `docs/reference/products/README.md` and `verkada-access.md`. The TD63 row and its terminal block were already there, and A9 (TD53 intercom door) was in the library.
2. `plot library list`: 35 typicals (A9 is the TD53 door), 4 parts, no TD53 or TD63 part.
3. `fetch_doc.sh .../td63-video-intercom-datasheet.pdf`: OK, 8 pages.
4. `fetch_doc.sh .../td63-video-intercom-quick-start-guide.pdf`: HTTP 403.
5. Web search found `td63-video-intercom-install-guide.pdf`. `fetch_doc.sh` on it: OK, 25 pages (V1.2, 2026-09-15).
6. Dumped the text of both PDFs with PyMuPDF. Then `pdf_pages.py --render` pages 2 and 4 of the datasheet and pages 18, 21 and 22 of the guide. Wiring is on guide p.21 (intercom as its own controller, with an access power controller) and p.22 (intercom as a badge reader on a Verkada controller: A to A, B to B, GND to the reader port's -).
7. Picked p.22, the Verkada controller wiring. That matches Isaiah's rule that a Verkada lock home run goes "To Access Control Panel".
8. `pdf_pages.py --render 2 --clip` around the front and side views, plus a PyMuPDF drawing listing to get exact boxes.
9. `pdf_stencil.py ... --look td63 --view front --width-in 4.7 --height-in 10.4 --size-box <body>`: 656 shapes. The preview matches the maker's page: 4.70 × 10.54 in, 1.3 % over on height because of stroke. No dimension lines or lettering.
10. `pdf_stencil.py ... --view side --width-in 1.3 --height-in 10.4`: warning, the shape is 39.5 % off. Ran it again with `--height-in` only: 1.90 × 10.43 in. That is right, because the drawn 1.3 in depth covers the body only.
11. `check_bundle.ts verkada.json`: ok, 1 look, 2 views, nothing outside. `plot stencil list verkada`: `verkada/td63`, art `vendor:verkada/TD63:front`.
12. Wrote `td63-part.json` from A9's intercom part: TD63 size, height 42.8 in to center (top at 48 in), terminals as on datasheet p.4, `GND` role `ground`. `plot part check`: pass, no advice.
13. `plot part save ... --name "Verkada TD63"`: saved `verkada-td63` v1.
14. `plot spec presets`, then `plot spec preset "Library lib-door-a9" --out a9.json`.
15. Built `a10.json` with a small Python script: the TD63 part in place of the TD53, and L1 changed to White to `RS-485 A-`, Green to `RS-485 B+`, Black to `GND` (home `-`, role `source-`), Red spare. Also new notes.
16. `plot spec check a10.json`: pass. 0 circuit, 0 wiring, 0 lint, 0 crossings. One advice: the strike by others has no `drawMa`.
17. `plot spec render`: `GND` printed across the intercom box's left edge. Moved the part's pins in `boxLayout` from `[..,0,9,15.75]` to `[..,9,15.75,22.5]`, rebuilt, checked again (pass), and rendered again. Now clean.
18. `plot job new "Verkada Test"`, then `plot typical new ... --kind door --wiring a10.json --subtitle --ingress --egress --fireAlarm` (dry run first). Added as **A1**, not A10.
19. `plot check "Verkada Test" A1`: pass. `plot typical show`: `notes: []`, `defaultCable: "TBD"`. The five spec note paragraphs were gone.
20. `plot typical edit ... --default-cable "L,A1" --note ×5`: the notes are back. Render and check: pass.
21. `plot typical save-to-library "Verkada Test" A1 --dry-run`: replied "saved", **and wrote the library**. `plot library list` then showed my typical as A1, and the shipped A1 (`lib-door-a1`) was gone from the list.
22. `plot typical code "Verkada Test" A1 --to A10`: error, it needs `--family A --number 10`. Ran it that way: renumbered.
23. `plot typical save-to-library "Verkada Test" A10`: version 2. The library lists 36 again: A1 `lib-door-a1` is back, and A10 is mine.
24. New job "Verkada Copy": `typical new --from-library A10` added A10. `device add --block IC --model TD63 --typical A10 --cable "L,A1"` added IC-1-01 and Sheet L01. `plot check`: pass.
25. Step 5, the independent visual check: **skipped**. This session has no Agent tool. The PNGs are left for a reviewer.

## Result

- Facts: `docs/reference/products/verkada.md` (TD63, with pages).
- Stencil: `verkada/td63` front and side, in `$PLOT_VENDOR_ART`.
- Library part: `verkada-td63`. Library typical: A10, "Verkada Keypad Intercom Door, Electric Strike, REX Motion Sensor".
- Checker: pass, no exceptions. Visual check: not run.
- PNGs: `/tmp/claude-0/agent-native/verkada/out/render.png` (spec render), `render-job-a10.png` (job render with notes), `maker.png` (guide p.22), `maker-p21.png` (guide p.21).

## Snags

1. **The sandbox blocks the skill's own commands.** `bash $S/fetch_doc.sh …` inside a `for` loop, and `python3 $S/pdf_pages.py …` with `S=` set, were refused as "too complex to verify" because `fetch_doc.sh` runs `git`. I expected the setup block in SKILL.md §0 to work as written. Workaround: one command per call, with full literal paths and no variables.
2. **The install guide name is wrong in the skill's world.** Verkada's "quick start guide" URL pattern (used for the TD53 in `intercom-door.md`) gives 403 for the TD63. The real file is `td63-video-intercom-install-guide.pdf`, and I only found it by web search. The skill says nothing about trying `-install-guide.pdf`.
3. **Facts file name.** The skill says to write `<maker>.md`, but Verkada's facts already live in `verkada-access.md` and `verkada-video.md`. I wrote `verkada.md` because the task said to. Now there are three Verkada files, and the TD63 row in `verkada-access.md` is not updated. I guessed.
4. **Two printed spellings of the terminals.** The datasheet p.4 prints `IN3`, `RS-485 B+`, `RS-485 A-`. The guide's block label on p.18 prints `IN 3`, `B`, `A`. The skill says "as printed" but does not say which document wins. I kept the datasheet words, to match A9. I guessed.
5. **The skill points to the wrong starting preset.** §4 says to use "Door A5" for a strike, but the closest is `Library lib-door-a9` (an intercom door). I found it only by reading the full preset list (over 140 rows, mostly cameras).
6. **No way to write a part's GND role from the manual.** The TD63 `GND` is the shared return for the inputs and RS-485. I set the role to `ground`, and A9 uses `signal`. Neither the part check nor the spec check cared. I guessed.
7. **There is no PoE power field.** The skill and the template say "give drawMa for anything powered". The TD63 runs only on PoE (about 23 W), and `part check` passed with no `drawMa`. There is nowhere to record the PoE class or watts.
8. **The side view's published depth does not match its drawing.** `pdf_stencil.py --width-in 1.3 --height-in 10.4` warned 39.5 % and took the mean, which gave a wrong 8.4 in tall stencil. I had to know to pass `--height-in` only. Also, the bundle keeps only one `source.note` per look, so the side view's note wrote over the front view's.
9. **The A9 GND conductor is missing.** The maker's p.22 lands the intercom `GND` on the controller's reader `-`. Library A9 (the TD53) leaves Red and Black spare. I wired Black to `GND` in A10. A9 likely has the same gap; Isaiah or a fix ticket should look at it.
10. **The box pin layout is hand-set.** The `boxLayout.pins` numbers I copied from A9 put `GND` on the box border. Nothing in `spec check` caught it (0 conflicts, 0 crossings). Only looking at the PNG did. I fixed it by guessing pin offsets.
11. **`typical new --wiring` drops the spec's notes.** The five note paragraphs in `notes.paragraphs` were not copied into the job (`notes: []`), and `defaultCable` was set to "TBD". I expected the wiring file's notes to come along. Workaround: `typical edit --note` five times, and `--default-cable`.
12. **`typical new` renumbers without asking.** The spec said `code: "A10"`, but the job made it A1, the next free number. Nothing warned that A1 is already a shipped library code.
13. **`save-to-library --dry-run` writes anyway.** The reply said "saved", and the library file changed. The guide says `--dry-run` works on any write.
14. **Saving a job's A1 hid the shipped A1.** After step 21, `library list` showed 35 typicals, with my intercom door as A1 and the shipped `lib-door-a1` gone. No warning was given. A human would have lost the A1 card reader door from new jobs. I fixed it by renumbering and saving again. My entry with the old A1 number no longer shows, but I could not check, with the commands available, that nothing else still points to it.
15. **`typical code` usage.** The command does not take `--to A10`; it needs `--family A --number 10`. The skill's "Which command" list does not show this command's flags.
16. **The stencil is not drawn.** I put `"art": "vendor:verkada/TD63:front"` on the part, but the door elevation and wiring box do not draw vendor art yet (SKILL.md says so). The lifted stencil has no effect on this typical.
17. **No visual check was possible.** This session has no Agent tool, so step 5 could not run. A human or another session has to review `render.png` beside `maker.png`.
18. **Decisions only Isaiah can make:** which of the maker's two wirings is EDC's TD63 door (I chose the Verkada controller one, p.22, over the intercom as its own controller with an Altronix, p.21); whether A10 should be its own typical or a part swap on A9 (`intercom-door.md` recommends a swap); the 48 in top height (Verkada publishes none); and whether to fix A9's GND.
