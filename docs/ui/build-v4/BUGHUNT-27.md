# Bughunt 27: bughunt 26's left list, then a small retail store with an IDF only

Run 2026-10-14 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 26's "Left" list (items 2 and 3; 1 and 4 were left alone as asked). Part 2 builds a kind of job the last hunts did not: a small retail store with one back-of-house IDF and no MDF, a wireless lock on the office door, a panic-bar rear exit, a dozen cameras of three kinds, one paging speaker zone, and a site plan Sheet with a camera on the parking lot's light pole. It issues the set and reads every page against the Schneider guide (`docs/design/schneider-guide/`). Each ruling is made by Claude, dated in `docs/spec/v2/typicals-decisions.md` ("Bughunt 27"), and Isaiah may overrule it.

How: `plot` (headless) built the job on a throwaway jobs root inside the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 x 844 through Playwright (`scripts/bughunt-27-desk.mjs`, one step per run). The issued set (23 pages) was read with `pdftotext` and every page drawn with `pdftoppm` and looked at; B01, B02, G02, H02, I01, L01 and V01 up close.

Tests: `test/bughunt-27.test.ts` (6). Each fails before its fix and passes after.

## Part 1: bughunt 26's left list

1. **Elevator cab reader and camera.** Left alone, as ruled (out of scope since 2026-10-07; waits on Isaiah).
2. **Two cameras on one pole each bought their own weatherproof box (Low). Fixed.** The Bill of Materials now buys one box a pole: cameras of a pole Typical (N12, N13, Q3, S1) within 5 ft of each other on one scaled plan share it, and the row's Where says "3 Devices on 2 poles". The surge protectors and mounts stay one a camera. The same box also printed "TBD TBD" for a part by others; a key row that ends "(by others)" now prints no TBD (`set-schedules/bom-poles.ts`, `bom.ts`). Harbor Point's two CD53s on N12 read one box.
3. **H02 had room for one door type's terminations at five doors (Low). Fixed.** Following Schneider's overflow rule (a long schedule runs on in a second copy to its right, SEC-H01 and SEC-I05), H02 draws Typical Terminations in a second column beside the first when the door types run past the page's foot. Each title takes two lines there, and the panel views give up width down to 30 percent of the page. Harbor Point's H02 draws A6 and B5 side by side inside the frame. Only when two columns cannot fit does the page still name the door type (`panel-layout/pages.ts`, `draw-wiring.ts`). Pages whose door types fit in one column are unchanged. Seen up close: B5's terminals read "Magnetic Lock Lock +"; they now read "Magnetic Lock +" (`terminals.ts`).
4. **Stacked IDF door cables.** Left alone, as asked.

## Part 2: Maple and Pine Outfitters

Job "Maple and Pine Outfitters" (`scripts/bughunt-27-job.ts`, plan from `scripts/bughunt-27-plan.mjs`, "Not a real store" on both pages): a 100 x 60 ft store at 1/8" = 1'-0" and its site at 1" = 20'-0"; IDF 105 in back of house with ACP-1-01 (AC42) and the PIM gateway GW-1-01 (M4); door 100 (entry, A6), door 104 (office, C1 wireless lock), door 103 (rear exit, a door contact only); six CD43 domes, two CF83-E fisheyes, three CB53-E bullets on the outside walls and a CD53 on the lot's light pole (N12) on the site plan; four ceiling speakers (V11) on zone "Sales Floor" from a Nyquist amplifier (V18); two WAPs. Issue's Renumber Typicals made them A1, C1, M1, N1, N2, P1, Q1, V1, V2 and W1.

### Found and fixed

1. **Renumber Typicals left one Typical's words naming another by its old code (Medium).** After Issue's own Renumber, V2's detail and the Cable Schedule said "To Zone 1 Speakers (Type V11)" though the speaker was V1, and C1 said "Type M4" on L01, the Legend and the Bill of Materials though the gateway was M1. Renumber and a new code now carry every "Type V11" in the job's Typical words with them (`typical-numbers.ts withTypeRefs`, `typical-actions.ts`).
2. **General note 3 sent the installer to a riser the set does not have (Low).** A one-closet job has no riser, yet every plan said "See the riser for closets, backbones and head-end equipment." It now says "See G02 ..." (the closet's wall layout) (`note-refs.ts`).
3. **Every door's Bill of Materials row read "TBD TBD" (Low).** The Devices row named key 1, the door contact, which has no part number. A door's row now names its card reader (A1: Verkada AD34) or a wireless lock that is its own reader (C1: Schlage AD-400-CY-70-MT) (`bom.ts leadKey`).
4. **I01 left a wireless lock's Access Control Board blank (Low).** Door 104 now reads "GW-1-01", as Schneider's I02 prints "GW-C-01" for a wireless door (`set-schedules/access.ts`).

### Tried and held up

- **Issue's list:** the pole camera on the site plan says it prints no length until a home run or the IDF's tag is on B02; the amplifier with a blank Zone says to type "Sales Floor" in it; Renumber Typicals closes up A6, M4, N12, V11 and V18.
- **One closet, no MDF:** no riser page; D01 puts all 16 network Devices on SW-IDF; G02's wall layout lists "(14) A1, (1) A7, (1) L, (1) L6, (5) U1" and the rack; G01, H01, H02 and I01 name IDF (105).
- **Site plan:** the pole camera runs to IDF 105, prints C-1-12 with "A7 N2" in its bubble, and its N01 row reads Pole, 14 ft, A7.
- **Undo and redo:** deleting C-1-04 with Renumber closes the tags up (C-1-05 becomes C-1-04 on port 6); Ctrl Z puts every tag and port back; Ctrl Shift Z and Ctrl Z again hold on disk.
- **Duplicate the site plan:** the card offers the next floor and to bring the Devices; the copy is B03 on floor 2 with the camera as C-2-01, and Issue names its missing length. Ctrl Z takes it away.
- **Rename and reopen:** renaming from Search renames the PLT and the Patching Schedule xlsx; a reload reopens it with the new name in the title block.
- **Phone width (390 x 844):** A01, A02, B01, B02, D01, G02, H02, I01, K01, L01 and V01 with no sideways scroll; the pole camera found by Search with its card; the Issue dialog whole.

## Left, with a recommendation

1. **A panic-bar exit has no Typical (Medium).** A door contact on door 103 with no reader lands on the AC42's Door 3 with Typical "None", a "Door 3 relay (wet)" lock and an estimated reader, REX and strike in the Power Budget, while Issue lists seven missing facts and says "it is on no reader door. Move it by its door's reader". Recommend: a monitored-exit door Typical (door contact and the exit device's REX switch on a Verkada door port, local alarm by the door hardware supplier, no reader and no lock), so a retail rear exit issues clean.
2. **A Nyquist amplifier alone names a head end the job lacks (Medium).** V2's detail says "The Nyquist system controller (Type V17) finds the amplifier ... the TL-SG1016PE switch in the head end cabinet" and "To Paging Switch in Head End Cabinet (Type V17)", and Issue says nothing, though a Nyquist amplifier needs a controller. The SPK Block's default V11 also prints "Head-end swap on existing wire" notes on a new store. Recommend: an Issue warning when a Nyquist amplifier has no V17 on the job, and a plain new-build speaker as the SPK default when Isaiah wants retail paging.
3. **An amplifier's zone line counts on top of its speakers' (Low).** G02 reads "(5) U1" and the Bill of Materials "5 runs" for four speakers home-run to AMP-1-01, because the amplifier's own "ZN-01-01" line counts too. Bughunt 19 counted the head end's (V17) zone lines once; the AMP (V18) was not ruled. Recommend: count an AMP's zone lines once as well, on the wall layout, the Cable Schedule and the Bill of Materials together.
4. **A duplicated site plan becomes floor 2 (Low).** Duplicate offers the next floor, so a second site plan's camera takes a floor 2 tag. Recommend: offer the source's floor when the Sheet is a site plan.
5. **I01's Device List for a wireless lock reads "DC(T2),LU(T2)" (Low).** The AD-400 reads cards and has its own REX, so Schneider would list CR and REX too. Recommend: list them when the lock part says it has them, as a lock with its own REX switch already reads REX.
6. **Elevator cab reader and camera, stacked IDF door cables:** bughunt 26's items 1 and 4 stand as they were.

## Overlaps

Other helpers ran beside this hunt. Shared: `docs/spec/v2/typicals-decisions.md` (appended). `test/bughunt-26.test.ts`'s H02 check now expects B5's diagram in the second column.

## Gates

Run on the branch with every fix, in the shared heavy slots:

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 405 files, 4,136 passed, 3 skipped. One test failed in that run, `test/bughunt-27.test.ts`'s I01 gateway check, because it ran while its fix was briefly taken out to prove the test fails without it; rerun alone with the fix it passes, with `test/bughunt-26.test.ts` (13 of 13).
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run test:rail`: passed at 1366 x 768, 33 states, none scrolls.
- `npm run test:rebuild`: 25 of 25 pages match.
- `npm run site:build`: built (37 files, 13.83 MB).
