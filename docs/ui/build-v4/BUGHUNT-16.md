# Bughunt 16: bughunt 15's left list, then a retail store with a small warehouse

Run 2026-10-07 on `claude/gallant-brahmagupta-12ilw6`. Part 1 acts on bughunt 15's "Left" list, each ruling made by Claude and dated in `docs/spec/v2/typicals-decisions.md` (Isaiah may overrule). Part 2 walks a new kind of job: a retail store with a small warehouse behind it.

How: `plot` (headless) built the job on a throwaway jobs root in the worktree (deleted after). The desk ran on the Vite dev server on 127.0.0.1 in Chromium at 1440 x 900 and 390 wide through Playwright (`scripts/bughunt-16-desk.mjs` and its steps file). The issued set was read page by page with `pdftotext`, and the riser was drawn with `page render`.

- **Job**, "Retail Store and Warehouse", job 26-160. B01 the sales floor plan with the MDF (120), B02 the warehouse plan with IDF 1 (111), both floor 1 of one building, each closet's tag on its own plan. B03 the site aerial. Store: two Verkada doors (A6), four cameras, ACP-1-01 in the MDF. Warehouse: two roll-up dock doors on the shipped Galaxy "Door D2" wiring (card reader, door contact, roll-up operator), an intercom at the back door (A9, Verkada TD53), three cameras. Site: three pole domes (N12) and a license plate camera (Q3) homed to IDF 1.

## Part 1: bughunt 15's left list

Tests: `test/bughunt-16.test.ts`, "left from bughunt 15" (5).

### L1. A relocated camera was bought new (Medium)
- Steps: mark C-1-02 Existing to relocate, `--to` a new spot. Read the Bill of Materials.
- Expected: its cable and work stay; no new camera, mount or box.
- Got (bughunt 15): it counted under Devices and Parts.
- Now: a relocated Device leaves the Devices and Parts groups and gets its own "Relocate" group ("Existing Cameras: move and run new cable", count, tags). Its cable rows stay. A relocated panel's Head End rows end "(existing)" (`set-schedules/bom.ts`).
- Fixed in: 427e7c4.

### L2. A board supply at 84 percent passed (Low)
- Ruling: a supply runs at or under 80 percent of its rating (the NEC continuous-load margin, 125 percent sizing).
- Now: Plot splits its own board supplies at 80 percent (an AL400ULPD8 takes 3,200 mA before DPS2 comes in), and the panel check warns past 80 percent: "Over 80 percent: LPS1-1-01 (Altronix AL600ULACM) carries 2,400 mA of the 2,800 mA it gives (86 percent). Keep a supply at or under 2,240 mA, so it can charge its batteries. Add a supply or move doors to another panel." Past 100 percent it still says "Over budget" (`panel-layout/budget.ts SUPPLY_LOAD_SHARE`, `build.ts splitBoardPower`, `check.ts`).
- Fixed in: 427e7c4.

### L3. A building with no panel (Low)
- Now: the warning stays and says what to do. No panel in that building: "Annex has no panel. Drop an ACP on one of its plans, and its doors land on it." A panel there, door pinned elsewhere: "Type ACP-1-02 in its Panel field to land it in Annex." (`panel-layout/index.ts`).
- Fixed in: 427e7c4.

### L4. Each building's first IDF is "IDF 1" (Low)
- Checked every place that names a closet. Bughunt 15 covered the schedules, G pages, H01, G01, the Patching Schedule and two pickers. Still bare: the closet pane's "Runs to" line and floor picks, the view card's closet picker and a new view's title, the riser's hover words and "on to" words, the agent's riser page items, the "Wrong closet" check, the Cable Schedule's "backbone to" words, and the note link to a wall layout, which could reach only the first IDF 1.
- Now: each says the building when another building has a closet of that name; a note link takes `{sheet:wall:IDF 1, Annex}` (`closets.ts closetNameIn, hasTwin`, `note-refs.ts`, `note-ref-choices.ts`, and the files above).
- Fixed in: 427e7c4.

### L5. A Switch port cell took any words (Low)
- Now: a port is a number from 1, a stack/slot/port ("1/1/12", "Gi1/0/12") or a named port with a number ("SFP 1", "PoE 3", "Uplink 1"). Anything else is marked in the grid ("Type a port number like 12, or a port name like SFP 1") and warned at Issue on any set: `Switch port "abc" is not a port. ...` The cell still keeps what was typed, as the IP cell does (`issue-network.ts`).
- Fixed in: 427e7c4.

### L6. Delayed egress lock and nurse call: not built
Asks for Isaiah, below.

## Part 2: the retail store and warehouse

Tests: `test/bughunt-16.test.ts`, "a retail store and its warehouse" (6).

### 1. The warehouse ran every cable to the store's MDF (High)
- Steps: MDF (120) tagged on B01, IDF 1 (111) tagged on B02, both floor 1. Cameras, dock doors and the intercom on B02. `plot closet land-all`.
- Expected: the warehouse runs to the IDF its own plan shows.
- Got: every Device on the floor ran to the MDF ("nearest" meant the floor's first closet), so the warehouse cameras landed on SW-MDF, 300 ft away, and IDF 1 sat empty.
- Now: two closets on one floor, each shown on its own plan Sheet: a Device runs to the one closet its own Sheet shows (its tag, or a home run that names it). A Sheet that shows both, or neither, keeps the old rule, so the Sample School is unchanged. The riser, schedules and Land all read the same pick (`closet-homes.ts placedFloorHome`, `links/closets.ts`). Ruling recorded.
- Fixed in: 427e7c4.

### 2. Every roll-up door printed the same cable tags (High)
- Steps: `plot spec preset "Door D2"`, `plot typical new --wiring`, two dock doors on D2. Issue.
- Got: "Two cables share tag CR-310-Ryyzz" four times; the Cable Schedule printed CR-310-Ryyzz on both doors. Galaxy writes its placeholders run together after a letter, and Plot read "Ryyzz" as a word.
- Now: CR-310-R0102 and CR-310-R0103 (`links/label-placeholders.ts`, used by `resolve.ts` and `tag-number.ts`). Ruling recorded.
- Fixed in: 427e7c4.

### 3. The intercom door's strike ran to a lock supply nobody drew (High)
- Steps: IC at the back door (A9) on a job whose panel is a Verkada AC43. Read G04 and H02.
- Got: LU-D, IC-D and REX-P ran to "Lock Power Supply, ACP-1-01"; H02, G01 and the Bill of Materials had no lock supply (a Verkada panel's own doors are wet).
- Now: an A9 door whose strike runs "To Lock Power Supply" gets LPS1 on its panel, with the next output; G04 names LPS1-1-01, H02 and G01 draw it, the Power Budget counts the strike (`panel-layout/build.ts intercomLocks`, `budget.ts`, `set-schedules/cable.ts`). Ruling recorded.
- Fixed in: 427e7c4.

### 4. The intercom's contact and REX went back to the MDF (Medium)
- Got: DC-D and REX-D, which land on the TD53's own inputs at the door, printed Termination Location "MDF (120)" and no length; the riser sent the intercom's A1, L2 and L3 "on to MDF" with its lock cables, though A1 lands on SW-IDF 1.
- Now: "IC-1-01, Back Door", Pathway "Estimate: at the door", 10 ft (the slack alone, so every cable still has a length). The riser's "on to MDF" counts only cables homed to the panel or its lock supply: "(1) L4, (1) E1, (1) E2" (`set-schedules/cable.ts atTheDevice`, `riser/riser-model.ts panelBound`). Ruling recorded.
- Fixed in: 427e7c4.

### 5. `typical new` said "Add Typical D1" and made D2 (Low)
- Got: the reply and History read "Add Typical D1, then 2 more edits"; the Typical kept the wiring's own code, D2, so `--typical D1` failed next.
- Now: "Add Typical D2" (`agent/commands-typical.ts`).
- Fixed in: 427e7c4.

### 6. A Typical whose wiring names no detail read "Layout and Wiring" (Low)
- Got: the Legend and Bill of Materials printed "D2 | Layout and Wiring" (D2's title is "Door Type D2 Layout and Wiring", no name after a colon).
- Now: "Card Reader, Roll-Up Door Operator, Door Contact", its main parts (`agent/commands-typical.ts wordsFromWiring`).
- Fixed in: d43e635.

### 7. A link to a renamed PLT landed on the list without a word (Low)
- Steps: `plot job rename`, then open the old `?plot=` link.
- Now: "Retail Store and Warehouse.plt is not in the jobs folder any more. It may have been renamed or moved. Pick it from the list." (`boot-plot.ts missingPlotWords`, `main.ts`).
- Fixed in: f7e01fe.

### 8. Two closets' switches read "SW-MDF" on the Bill of Materials (Low)
- Got: Head End "SW-MDF | Network Switch (by others) | 2 | SW-MDF in MDF, SW-IDF 1 in IDF 1".
- Now: Item "Network Switch" when the row holds boxes of two tags (`set-schedules/bom.ts`).
- Fixed in: f7e01fe.

## Left, with a recommendation

1. **Asks for Isaiah: delayed egress lock and nurse call (gap).** Not built, as told. Plot has no delayed egress lock in its library and no nurse call system. Recommend: when he names the products, bring each in with `plot-new-system`.
2. **No Verkada roll-up door (gap, Medium).** The only roll-up wiring Plot ships is Galaxy's D2 (an HID-style reader, Mercury family), so a Verkada store's dock doors get "Two systems: ACP-1-01 is a Verkada panel, and 2 of its doors (150, 151) use Mercury Typicals", and "No voltage: CR-1-03, CR-1-04" (D2's reader gives no draw). D2 also keeps Galaxy's literal "310-R" in its tags. Recommend: a Verkada roll-up Typical (AD34 reader, overhead contact, operator dry contact on the door relay) through `plot-new-system`, with EDC's "CR-D-yy-zz" rule.
3. **The riser's backbone count runs across the field trunk (Medium).** At IDF 1 the tick words "(1) A1, (2) L1, (2) L3, (2) L2, (2) D1, (1) L4, (1) E1, (1) E2" run right into the branch label "A1,L2,L3,L4,E1,E2 (Typ.)". The right feed's count already breaks into lines (`rightFeedLabel`, bughunt 15); the backbone tick in `riser-draw-backbones.ts` needs the same, which needs the field trunk's x from `riser-draw-links.ts trunks`. Recommend: hand the trunk x to the backbone drawer and reuse `rightFeedLabel`.
4. **The intercom's at-the-door cables still count into IDF 1 (Low).** G03's Incoming Cables and the riser's branch "A1,L2,L3,L4,E1,E2 (Typ.)" still count A9's L2 and L3, which end at the intercom. Recommend: drop a cable whose home is the Device itself from the riser group and the wall's incoming count, as G04 now does.
5. **The MDF's Incoming Cables leave out the door cables that come over the backbone (Low).** G02 reads "(4) A1, (2) L" while ACP-1-01 lands doors 150, 151 and the back door's lock, whose cables arrive from IDF 1. Recommend: add the riser's `onward` cables to the landing closet's Incoming line, "(2) L1 ... from IDF 1".
6. **No length for door cables from the warehouse to the MDF (Low, owned by UI audit 17's blank-length warning).** The dock doors' cables run IDF 1 to MDF on the backbone, but no plan shows both closets, so the leg is unmeasured and G04 prints no length; the warning then says "B02 shows no home run and no tag for MDF (120)", though B02 shows IDF 1. Recommend: when the backbone leg is the only thing missing, say so: "Draw the backbone from IDF 1 to MDF on one plan, or type its length."
7. **H02's Termination Schedule has no row for the intercom door's lock output (Low).** LPS1-1-01 Output 1 feeds the back door's strike; H02 draws the supply but lists no door on it. Recommend: a row "160, intercom IC-1-01, LPS1 Output 1".

## Overlaps

- UI audit 17 owns the blank-length warning (`issue-checks.ts`); this hunt left that file alone and gave the at-the-door cables a 10 ft estimate instead, so the warning has nothing new to say.
- Control sweep 4 merged in between pushes (`test/control-sweep-4*.test.ts`); no shared files.

## Checked and fine

- **Bad input:** project names "Retail Store & Warehouse: Phase 2" ("can't use :") and "" refused in plain words; a second closet named IDF 1, a blank closet name and a rename onto MDF refused; a drop at 999,999 refused; an unknown Sheet lists the real ones.
- **Desk edits:** a camera's Location blanked, then "  Aisle 3 / <b>Dock</b>  " (saved trimmed, as words), then a reload right after Enter: saved. Ctrl+Z and Ctrl+Shift+Z step the Location back and forth.
- **Two PLTs in one folder:** every `plot` command asks which ("Retail holds 2 PLTs. Name one: ...").
- **Rename then reopen:** `plot job rename` renames the PLT and its Patching Schedule workbook; the new link opens; the old link says the file is gone (fix 7).
- **Phone width:** B02 and G04 at 390 px: no sideways scroll.
- **Pages:** A02's Legend, A03, D01 (two closet headings), G01, G02/G03, G05, H01, H02, I01 (the intercom row), K01, N01 (pole cameras read Pole, N/A, N/A) and O01 read right apart from the items above.

## Tests

- `npx tsc --noEmit`: clean.
- `npx vitest run --maxWorkers=1`: 351 files passed, 3 skipped; 3764 tests passed, 3 skipped. `test/bughunt-16.test.ts`: 11.
- `npm run test:walk` (throwaway jobs root): 97 steps, 0 failures.
- `npm run site:build`: built (36 files, 13.58 MB).
- `npm run test:rebuild`: 23 of 23 pages match.
