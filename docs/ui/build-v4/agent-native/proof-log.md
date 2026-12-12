# Altronix proof log (2026-10-02)

Env: PLOT_JOBS_ROOT=/tmp/claude-0/e2e/jobs, PLOT_VENDOR_ART=/tmp/claude-0/e2e/art, DL=/tmp/claude-0/e2e/dl, work=/tmp/claude-0/e2e/work. `plot` = `node bin/plot.mjs`, `$S` = `.claude/skills/plot-new-system/scripts`.

## Commands

1. Read `.claude/skills/plot-new-system/SKILL.md`, `.claude/skills/plot/SKILL.md`, `docs/agents/plot-for-agents.md`, `docs/reference/products/README.md`, `door-hardware-common.md`, `docs/ui/writing-rules.md`. OK.
2. `plot help`, `plot spec presets` OK. `plot spec preset "Door B4" --out work/b4.json` OK (786 lines). B4 has no supply part; lock home run is words only.
3. `curl` altronix.com/products/AL600ULACM and AL400ULACM: found DS_ACMseries.pdf, ACMseries_DIP.pdf, and a CAD `.dwg` (AL400ULACM.dwg).
4. `bash $S/fetch_doc.sh .../DS_ACMseries.pdf $DL/altronix` OK, 4 pages. `fetch_doc.sh .../ACMseries_DIP.pdf` OK, 12 pages.
5. WebSearch for the Securitron M62 manual; `fetch_doc.sh "https://static-mpc-spear-production.assaabloy.com/asfe//Fetchfile.aspx?id=45247" $DL/securitron M62_install.pdf` OK (PN 500-10420 Rev F). Also fetched AADSS1058197.pdf: turned out to be the M38/M68 manual, not used.
6. `python3 $S/pdf_pages.py <pdf> --render N` for M62 p8, ACM p7, p8, DS p3. Looked at each.
7. `pdf_pages.py ACMseries_DIP.pdf --render 7 out/maker-wiring.png --dpi 200` OK (maker page for the reviewer).
8. `pdf_stencil.py ... --page 3 --clip 182,290,406,575 --view front` gave 12.12 x 15.65 in, a dimension line kept. Re-run with `--clip 182,293.5,406,575`: 12.23 x 15.50, clean.
9. `pdf_stencil.py ... --view side` right view (441,293.5,527,575): Ø glyphs and leader lines kept. Switched to the left view; first try 4.59 x 15.19 (extension line in clip). Third try `--clip 81.5,297,162.5,572 --size-box 82.3,297.7,161.7,571.2`: 4.54 x 15.50, one centerline still kept.
10. `node $S/check_bundle.ts $PLOT_VENDOR_ART/altronix.json` ok; `plot stencil list altronix` ok, art id `vendor:altronix/AL600ULACM:front`.
11. Wrote `work/m62d.json` (Securitron M62D, 5 leads). `plot part check` pass.
12. Wrote `work/al600ulacm.json` (73 terminals, built by a short Python script). `plot part check` failed: G, BAT +, BAT - had no role. Set G `ground`, BAT `source+`/`source-`. Pass.
13. `plot part save work/al600ulacm.json --name "Altronix AL600ULACM"` -> `altronix-al600ulacm` v1. `plot part save work/m62d.json --name "Securitron M62D"` -> `securitron-m62d` v1.
14. Built `work/altronix-door.json` from B4: ML swapped for M62D, L3 on C/NC, L4 given `homeTerminals` (OUTPUT 1 NC / COM), `homeRatings` (ACM8 Output 1, 3500 mA), `fireRelease`; PS part added (role remote, slot backboard).
15. `plot spec check` -> 4 "No power" findings on the supply's own ACM8 `Power`/`Control` inputs (factory wired inside the box).
16. Try A: factory wiring as spec `jumpers`. Check passes, but `plot spec render` draws the supply as a loose box at the door with floating jumper lines and puts key bubble 7 at the floor of the door elevation. Rejected.
17. Try B: land L4 on both the maglock and PS OUTPUT 1. Check passes (38 crossings); render runs the lock wires through the maglock box to a supply drawn at the door. Rejected.
18. Final: PS dropped from the typical; the supply lives in L4's home-end fields and the notes. `plot spec check` pass, no circuit findings. Advice only: CR and REX (preset parts) have no `drawMa`.
19. Negative test: L4 rating set to 100 mA -> checker reports Overload on "ACM8 Output 1". Rating set back to 3500.
20. `plot job new "Altronix Proof"`, `plot sheet add --section B --name "First Floor" --floor 1` -> B01 (no underlay; no plan file to place).
21. `plot typical new "Altronix Proof" --kind door --wiring work/altronix-door.json --subtitle ... --ingress ... --egress ... --fireAlarm ... --note x2` -> numbered A1. `plot typical code ... A1 --family B --number 1` -> B1.
22. `plot device add --block CR --sheet B01 --at 12,8 --location "Main Entrance"` -> CR-1-01. `plot device set CR-1-01 --typical B1` -> also added Sheet L01.
23. `plot check "Altronix Proof"` -> pass true, failing [], B1 circuit [], wiring [], 5 crossings (advice).
24. `plot typical render "Altronix Proof" B1 --out out/typical.svg --png out/typical.png`. Looked at it: wiring follows Securitron Fig. 14 and Altronix p. 6; nothing clearly wrong to fix.
25. `plot typical save-to-library "Altronix Proof" B1` -> version 1. `plot library list` shows the typical and both parts.
26. `plot spec from "Altronix Proof" B1` confirms L4 home fields survived the job round trip.
27. Wrote `docs/reference/products/altronix.md` (86 lines). Not committed.

## Snags

1. **No way to draw a head-end supply in a door typical.** A `powerSupply` part with `role: "remote"` and `slot: "backboard"` is still drawn: a box at the door's wiring row and a key bubble at the floor of the exit elevation. Landing L4 on it runs lock wires through the maglock box. The skill's step 4 never says where the supply goes. The Altronix shows only in L4's hidden home fields and two notes.
2. **The supply's own inputs fail the checker.** The ACM8 `– Power +` and `– Control +` are fed by factory wiring inside the box. With no internal-link field on a part (`internals` has only contact, coil, jack, button), `plot spec check` reports "No power" on them. Spec `jumpers` fix the check but get drawn.
3. **`homeTerminals` does not show.** `types.ts` says "the typical's notes list it", but neither `spec render` nor `typical render` printed "OUTPUT 1 NC". I had to put it in a `--note` by hand.
4. **No battery role.** `part check` wants a role for `+ BAT –`; the list has none for a battery that is charged and also feeds the load. I used `source+`/`source-`.
5. **`--drop-dims` leaves things.** In the side view it kept diameter (Ø) glyphs, leader lines, and one knockout centerline, and in the front view one dimension line when the clip touched it. Worked around by switching views, tightening the clip, and using `--size-box`. One centerline is still in the side view.
6. **`pdf_stencil.py` dies on a closed pipe** (BrokenPipeError when piped to `head`). Harmless, but it looks like a failure.
7. **`plot spec presets` lists "Door A1" twice.** You cannot tell the two apart by name.
8. **`typical new --kind door` defaults to family A.** A maglock door got A1, which is the strike door's code in the EDC library. You have to know to pass `--family B` or run `typical code` after.
9. **`spec from` keeps the preset's old title** ("Door Type B4 Layout and Wiring") after the typical became B1. The render shows B1.
10. **`device set --typical` added Sheet L01 with no warning in the usage text.** The `changes` reply does say so.
11. **Docs disagree.** Altronix's AL400ULACM output rating is 3.5 A in the guide and 2.5 A in the datasheet. Securitron's newer link (AADSS1058197.pdf) is the M38/M68 manual, not M62. The M62D lead `NC` is the contact that is closed with the door shut, which reads backwards. Plot follows the maker's printed names.
12. **The B4 preset puts the maglock at 42 in on the latch jamb** (copied from Schneider's gate door). A Securitron M62 mounts on the header (p. 2). I kept the preset because of the fidelity rule. Isaiah should decide.
13. **No fresh-subagent reviewer step run here** (by instruction). The maker page is `out/maker-wiring.png`.
14. No human was needed. All downloads worked with curl. No Inkscape on the VM; that did not matter, because Altronix has no Visio stencil on its page (a `.dwg` only) and the PDF route worked.
