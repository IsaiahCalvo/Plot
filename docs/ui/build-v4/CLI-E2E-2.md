# CLI-E2E-2: three more jobs from the command line

An agent with only the `plot` command and the docs (`AGENTS.md`, `docs/ui/writing-rules.md`, `docs/agents/plot-for-agents.md`, `.claude/skills/plot/SKILL.md`, the rulings in `docs/spec/v2/typicals-decisions.md`, the LENS, paging and clock design notes) built three jobs from blank to an issued set. It did not repeat what `CLI-E2E.md` found. Each issued PDF was read with `pdftotext` and its key pages looked at with `pdftoppm -r 100`. Branch `claude/gallant-brahmagupta-12ilw6`, 2026-10-03.

## The jobs

All three ran on a throwaway jobs root over a two-page PDF floor plan made with PyMuPDF (printed scale 1/8" = 1'-0"; Plot placed it at 3/32").

1. **Birch Hill Elementary** (mixed Verkada, two floors). MDF, IDF 1 and IDF 2 with their tags on the plans; switches by others. AC42 in the MDF, AC41 in IDF 1, AC62 in IDF 2. Doors: A6, A1, A2 (Wiegand), C2 (wireless lock with its PIM), an M4 gateway Block. Cameras CD53, CM42, CB53-E, CH53-E; Wi-Fi. J-hooks, conduit, home run, match line, a note, IP facts, access, camera, cable and parts schedules, the Patching Schedule, the Door Schedule on I02, two revisions. 26 pages.
2. **Cedar Grove Middle School** (LENS IP, paging, clocks). LENS IP head end (X7), three IP buttons, a 4-button box, three exterior and four interior strobes (Plot added EXP-1-01), ATS (X8). Nyquist head end (V17), amplifier (V18) on zones "1, 2", nine speakers. Sapling master (Z1), classroom, gym, two-sided and repeater clocks. LENS, zone, amplifier, clock and cable schedules; LENS, paging and clock risers. 23 pages.
3. **Dogwood Library** (small Mercury). LP1502 with MR52, A1 as the CR Block's Typical, A2, A3, A5 doors, a camera with a 26-letter tag. A3 deleted (after moving its door to A1), Renumber Typicals (A5 became A3), then undo, redo, undo, undo and three redos through the CLI. 10 pages.

## What the PDFs show

- **No Esri** anywhere in the three sets.
- **PIM cable L6** on C2 and M4 everywhere: termination schedule, riser ("(2) L6"), cable schedule, parts list.
- **Maker column blank** for L6 in the parts list (no part number), as ruled.
- **One switch name:** SW-MDF, SW-IDF 1 and SW-IDF 2 read the same on the wall layouts, the Patching Schedule, the parts list and the cable schedule. The one exception is the paging head end (left item 2).
- **Verkada Wiegand terminals:** A2 lands on Door 2 +, −, D0, D1, RLED, GLED on the AC42 and the AC62.
- The AC62 PIM message shows in `panel list` and now in `job issue`.

## Gaps found and fixed

| # | Gap | Fix |
|---|---|---|
| 1 | `--block CD53` and `--block CB53-E` failed: the Blocks are "Verkada CD53" and "Verkada CB53-E", and no doc said so. | A camera Block is found by its model (CD53, cb53, CB53-E). Docs say so. |
| 2 | No command for a closet's "Show on plan" tag; only `act` with ids. | `plot closet spot <job> MDF --sheet B01 [--at x,y]`, centered on the spot; a second call moves it. |
| 3 | No command for Land all, so every camera needed `--switch --switchPort` by hand. | `plot closet land-all <job> [<closet>]`: the desk's Land all, one step. |
| 4 | No named command for the Patching Schedule. | `plot schedule sheets <job> patching`. |
| 5 | `job issue` listed only the set gaps and Typical numbers. The desk's Issue also lists link problems, panel findings, bad Patching cells, TBD Typicals and title block fit; the AC62 PIM and an IP of 10.20.1.300 went out unseen. | `job issue` lists every one (`src/agent/issue-warnings.ts`). The network check moved from the desk's files to `src/document/issue-network.ts` so the CLI can run it. |
| 6 | A command that changed nothing (`sheet north --deg 0` on a Sheet already at 0) saved an empty undo step. | It replies `changed: false` and saves nothing. |
| 7 | Every strobe and clock read "Wrong Typical: ST-E-1-01 is undefined, but Typical X6 is a lens detail." | Strobes take lens Typicals and clocks clock Typicals; a symbol with no word uses its Block's name. |
| 8 | Every strobe, button box and speaker line read "Not landed", though the cable schedule names the LENS cabinet or amplifier output it lands on. | School-system field cables (not A codes) land on their system's head end. Data cables still need a switch port. |
| 9 | A paging zone's speakers (ZN-01-01, on purpose) and the head end's A1 and U3 (both PA-01-01) read "cables are tagged ... Give each its own label." | One Device's cables and one zone's 70 V line may share a tag. |
| 10 | Cable labels read the switch name as a rack number: "PA-SW-MDF-01", "AMP-SW-MDF-01". | A rack or board number never comes from a switch; a landed port fills "Port or Zone" and pads to two digits: PA-01-06. |
| 11 | H02 gave the C2 battery lock "Door 3 relay (wet)" as its lock power. | "None (battery lock)". |
| 12 | The parts list said "ACP, no Typical yet" for panels H Sheets draw. | "ACP, see Head End and the H Sheets". |
| 13 | LENS and paging risers: labels on fanned lines ran into the right column's boxes ("SIP, plus RJ11 backup", "Network, or E1 to NQ-E7010", "HT813 ATA" cut off), and "Wi-Fi" printed over "E2 (18/2), 15 ft max". | A fanned line turns early enough for its label to sit on its last leg; a lone line's label sits halfway along. |
| 14 | `SKILL.md` said a new IDF gets an N1 backbone; it gets CAT6 (A1) in one building. Docs did not say the LENS IP and ATS Blocks need `--typical X7` and `X8`, or that Land all must run again after new data Devices. | Corrected and added, with the new commands, in `SKILL.md` and `plot-for-agents.md`. |

Tests: `test/cli-e2e-2.test.ts`.

## Left, for Isaiah or later (all seven fixed 2026-10-03, tests in `test/cli-e2e-2-left.test.ts`)

1. **Fixed 2026-10-03: AC42 PIMs take door ports.** Verkada's page confirms it; every PIM on an AC42 or AC12 now chains on Door 1 (Reader 1), wired doors take Doors 2 to 4, and a fifth PIM warns (ruling in `typicals-decisions.md`). Was: Plot puts the C2 door's PIM on Door 3 and the M4 gateway on Door 4, and a fifth and sixth (a second floor's C2 and gateway) fail with "No port". Verkada's setup page says the AC42 takes PIMs on Door 1 only, up to four. Recommendation: on the AC42 (and the AC12's Reader 1) every PIM rides Door 1's RS-485 and takes no other door port; Door 1 then holds no wired door. This changes the panel model, so it needs a ruling.
2. **Fixed 2026-10-03: two switches for the paging head end.** Land all puts the amplifier on the head end's TL-SG1016PE (Port 7 up) and only the V17 uplink on SW-MDF. Was: Land all puts PA-1-01's and AMP-1-01's CAT6 on SW-MDF, while V17, V18 and the paging riser draw them on the cabinet's TL-SG1016PE. Recommendation: make the V17 cabinet's TL-SG1016PE the paging switch; Land all lands the amplifier there and only the V17 uplink on SW-MDF.
3. **Fixed 2026-10-03: the riser called a C2 door a gateway.** It now lists it as "To Card Readers with PIM"; only M4 reads as a gateway. Was: "To Schlage PIM400-485 Gateways (Typ. of 1): CR-1-05". Recommendation: list a C2 door with the card readers ("with PIM") and keep the gateway line for M4 Devices.
4. **Fixed 2026-10-03: Sheet numbers were not reused.** A riser or system diagram Plot makes now takes the lowest free number (C01 again); a Sheet he adds keeps one past the highest. Was: Deleting C01 to C03 and adding the risers again gave C04 to C06. Recommendation: a new Sheet takes the lowest free number in its Section.
5. **Fixed 2026-10-03: a same-floor IDF's backbone** now runs down each lane and across the floor band to the MDF. Was: it printed as a stub "(1) A1" beside the IDF box with no line to the MDF. It reads, but a line would be clearer. Recommendation: draw it across to the MDF on the same floor band.
6. **Fixed 2026-10-03: the clock riser said "MDF network switch (by others)"**; it now says "SW-MDF, network switch (by others)", and the paging riser's network box names SW-MDF too. The master's cable lands on SW-MDF. Recommendation: the seeded clock and paging risers name the closet's switch the way G02 does.
7. **Fixed 2026-10-03: the ATS Block had no default Typical**; it now takes X8. Was: it had none, so a bare ATS draws seven spec warnings. The 2026-10-02 ruling lists the LENS Blocks' defaults without it. Recommendation: give ATS X8 by default.

## Checks run

`npx tsc --noEmit` clean. `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 244 files, 2962 tests pass (3 skipped). `npm run test:walk`: 97 steps, 0 failures. `npm run site:build`: built.

After the seven left items (2026-10-03): `npx tsc --noEmit` clean. `npx vitest run --maxWorkers=1 --exclude "**/*walk*"`: 245 files, 2970 tests pass (3 skipped). `npm run test:walk`: 97 steps, 0 failures. `npm run site:build`: built. Looked at with `pdftoppm -r 100`: H02 (PIMs on Door 1), the paging and clock risers (C01, C02) and the security riser with a same-floor IDF.
