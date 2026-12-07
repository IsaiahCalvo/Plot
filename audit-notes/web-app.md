# Plot web-app audit notes

Auditor pass on local Nightly. No product code. No PRs.

- Branch under test: `claude/gallant-brahmagupta-12ilw6` @ `59c57b9` (PR #780 layout; pass 5 desk was `85c5d4a9b`)
- Notes branch: `audit/web-app`
- Evidence: `qa-evidence` `2084fe7f3` watch shots; pass 5 was `a1a448fb7`
- How: Vite `http://127.0.0.1:5173/?nightly=1`, `PLOT_JOBS_ROOT=/tmp/plot-audit-jobs`, throwaway job Plot Test / Test.plt
- Sizes: 1440×900, 1280×800, 390×844, 430×932, 844×390
- Did not sign in to production or nightly sites. Did not create accounts.

## Issues filed this pass

| Issue | Prefix | Severity |
| --- | --- | --- |
| [#752](https://github.com/IsaiahCalvo/Plot/issues/752) | [Audit-UI] Export is eight solid blue primary buttons | medium |
| [#750](https://github.com/IsaiahCalvo/Plot/issues/750) | [Audit-UX] Template / Blocks / Stencil mixed names | medium |
| [#749](https://github.com/IsaiahCalvo/Plot/issues/749) | [Audit-UX] Home Projects says Local drawings | medium |
| [#751](https://github.com/IsaiahCalvo/Plot/issues/751) | [Audit-UX] Annotations list all say Earlier | medium |
| [#753](https://github.com/IsaiahCalvo/Plot/issues/753) | [Audit-UX] Keynotes Puff with no explanation | low |
| [#755](https://github.com/IsaiahCalvo/Plot/issues/755) | [Audit-UI] Share reuses the same icons | medium |
| [#756](https://github.com/IsaiahCalvo/Plot/issues/756) | [Audit-UI] File menu Nightly row wraps | low |
| [#754](https://github.com/IsaiahCalvo/Plot/issues/754) | [Audit-Mobile] File / Layers clipped by phone bar | medium |
| [#760](https://github.com/IsaiahCalvo/Plot/issues/760) | [Audit-Mobile] Place Loop bar covers File | high |
| [#757](https://github.com/IsaiahCalvo/Plot/issues/757) | [Audit-Mobile] Portrait desk is mostly empty | medium |
| [#759](https://github.com/IsaiahCalvo/Plot/issues/759) | [Audit-Compare] DXF only, not DWG | medium |
| [#758](https://github.com/IsaiahCalvo/Plot/issues/758) | [Audit-Compare] No Bluebeam overlay compare | medium |
| [#761](https://github.com/IsaiahCalvo/Plot/issues/761) | [Audit-Compare] No device photos vs System Surveyor | medium |
| [#762](https://github.com/IsaiahCalvo/Plot/issues/762) | [Audit-Compare] BOM is not a live D-Tools SI takeoff | medium |
| [#763](https://github.com/IsaiahCalvo/Plot/issues/763) | [Audit-Feature] Camera can take Door Typical A1 (same code as CAT6) | high |

## Comments on existing issues (new facts only)

- [#737](https://github.com/IsaiahCalvo/Plot/issues/737): at 844×390 on this SHA, Issue Revision 0 is fully visible (x=680 w=111). Live-site cut-off not re-checked.
- [#738](https://github.com/IsaiahCalvo/Plot/issues/738): still true locally; Export rows still short and all blue.
- [#719](https://github.com/IsaiahCalvo/Plot/issues/719): at 1280×800 Perpendicular/Tangent reachable; help still clipped; zoom scale list still cuts after 1"=30'-0"; snap covers Issue.
- [#720](https://github.com/IsaiahCalvo/Plot/issues/720): at 390×844 camera tiles show CD43/CD53/CD63. Wireless lock still “Wireless lock…”.

## Covered this pass

- Home Projects first paint and Local drawings grouping
- Desk chrome at 1440 and 1280: File, Share, Issue, account, Settings (General + Drawing), Snap, Zoom
- Left rail panes: Pages, Layers, Blocks/Template, Schedules (incl. Nightly Labor empty card), Typicals, Closets, Links, Keynotes, Annotations, History
- Dock icons present; flyout groups did not capture (script always hit Elements)
- Phone bar: Find, Pages, Template, Tools, Layers, File at 390 and 430
- Phone Tools: Select, Measure, Cloud, Text, Callout, Pen, Line, Erase, Wall, Opening, Location, divider, Pathway, Undo, Redo, Fit
- Exports started: PDF, PPTX, XLSX, backup `.plt`, `.kvjob` downloaded. DXF opens a preview (honest “can't write DWG”) instead of an instant download
- Nightly Labor card: empty state “No labor yet…”, Export .xlsx, Calculators. Works
- Place Block: Once/Loop bar, next tag C-1-01. Click on sheet did not land a device in the follow-up (place bar stayed)

## Works as labeled (no new issue)

- Issue Revision dialog: Whole set, 11x17, record in Drawing List, “1 Page on 11x17” matches this test job (only B01)
- Share vs File export list is the same eight formats
- Send to Survey / Walkthru need sign-in (not tested; no production accounts)
- Pages list: Cover / Floor plans / Risers / Schedules sections
- Typicals empty state is clear
- Settings General + Drawing: Minimap, tool sets, shortcuts
- 1440 and 1280: Issue Revision 0 fits after #736

## Pass 2 (place + schedules)

CLI `device add --block C --typical A1` placed C-1-01 live on the desk (Outside edit). Schedules updated: Camera 1, Patching 1, Cable 4, BOM 1, Labor 17.2 h / $2,800. Pages gained G01 Schedules and L01 Door Details. That last part is #763: A1 is a door typical, not a camera typical, and it shares a code with cable A1.

Exports from pass 1 (empty job): PDF 69 KB, PPTX 207 KB, xlsx 13 tabs (no Patching/Door/Labor/Wi-Fi — Labor is its own Export on the card), backup `.plt`, `.kvjob` with empty items (no devices yet). DXF preview is honest.

## Pass 3 (dark, flyouts, walk, Rev 1, two tabs, timings, math)

Local Nightly, same SHA. Jobs: Audit Math (2 then 3× CD43 + 1× CR), Walk UI (desk import of `walk-baseline.kvjob`). Desktop 1440×900. Did not sign in.

### Timings (ms)

| Action | ms | Note |
| --- | --- | --- |
| Home first paint | 2504 | Projects list still empty; `/api/plots` already has 4 jobs |
| Open another Project → Audit Math | 4425 / 4738 / 4750 | jank; title still “Project settings…” while waiting |
| Open Walk UI | 5165 | same |
| Second tab on same job | 7124 | take-over banner after load |
| Settings open | 1145 | |
| Switch Dark | 289 | |
| Title block enter (dblclick) | 450 | |
| Dock flyouts (8 groups) | 217–229 | |
| Sheet G01 / B01 | 159 / 290 | |
| Block place click | 930 | third CD43 |
| Schedules after place | 547 | |
| Issue dialog | 116 | |
| Export PDF / PPTX / xlsx / backup / kvjob | 244 / 1095 / 74 / 85 / 239 | PPTX slow, not jank |
| DXF “25s” | 25001 | auditor waited on a download that never comes (preview dialog) |
| Walk review / land | 71 / 1348 | |
| CLI Issue Rev 0 / Rev 1 | 1641 / 1497 | |

Video of the slow opens: `evidence/audit-web-app/pass3-desk-full.mp4` (5:15). Home empty first paint: `pass3-home-empty.mp4`. Last-open restore: `pass3-last-open-restore.mp4`.

### Math (hand-checked; no high mismatch)

Audit Math start: 2× Verkada CD43 (Typical N1) + 1× CR (Typical A6, strike by others).

- Camera schedule: 2. Door: 1. Access: 1. Patching: 2. Cable: 6 (2× CAT6 + L1–L4). BOM total: 3.
- Labor: 18.98 h / $4333.50. Access 5.0 h / $1775 (lock by others — Typical A6 `byOthers: true`). Video: 2× indoor 4 h $640 + setup 0.18 h $40.50 + 2× run 5.8 h $928 + PM min $50 + training 4 h $900 = 13.98 h / $2558.50. Cabling $1568 is above the $1400 small-job floor, so no `vk.cabling.min.small`.
- After UI place of a third CD43: 4 devices. Camera 3, BOM N1 qty 3, A1 cables 3, labor 23.97 h / $5137.75 (3×2 h + 0.27 + 8.7 + 4 + 5). G01 printed schedules match.
- Camera grid Model column empty is Type-vs-Model UX, not a count mismatch. Not filed as math.

### Dark mode

Works. `html[data-theme=dark]`, `plot.appearance=dark`. Chrome rgb(19,19,21), rail rgb(28,28,30). Paper stays light (correct for drawings). Settings: Light / Dark / Match system. Cover, title block, G01 readable. Sign in in Settings not clicked.

### Dock flyouts

All eight carets open (~220 ms): Elements, Lines, Annotations (`g-shapes`), Annotate, Place, Modify, Edit, Tool sets. Dark flyout on dark dock.

### Title block and Issue Rev 1

Job Number 24-118, Audit Math, First Floor Plan. Rev 0 Issued for Submittal 12/07/26 QA. Rev 1 As-built 12/07/26 QA. Double-click enters Title block HUD + right panel (Systems / Project / Site / Address / Job no. / Title / company). Cover shows “Revision 1”. Issue button “Issue Revision 2”. Files on disk: `Audit Math Rev 0.pdf` and `Audit Math Rev 1.pdf`. Dialog warns “1 Block on B01 is new since revision 1 and has no revision cloud” and “B01 has 4 Blocks and no floor plan”.

### Walk import

CLI with `--block Camera=Verkada CD43 --block Door=CR` lands 4 devices on B02/B03. Desk File → Import a walk: review “Adds 2 plan Sheets and 0 devices”, “Not in this job 4”, Camera pick 59 Blocks, Door 4 Blocks. After picking CD43 and CR, toast “Imported 2 plan Sheets and 4 other Sheets and 4 devices from QA Walk Export.” Filed [#778](https://github.com/IsaiahCalvo/Plot/issues/778).

### Two-user local mock (no live sign-in)

Same Playwright context, two pages. Tab B: “Audit Math is open in another tab. This tab is read-only… Take over editing.” After take-over: Tab A “You took over this job in another tab. This tab is now read-only.” Tab B editor “Up to date.” CLI `device set C-1-01 --location "Lobby desk"` toasts “Outside edit: Edit C-1-01: Location.” Works as labeled. Do not file.

### Recheck closed audit issues

`gh issue list --state closed --label audit` hits #32 (chore), #585 and #694 (Tester). None of this session’s `[Audit-]` issues are closed. Nothing to reopen.

### Issues filed this pass

| Issue | Prefix | Severity |
| --- | --- | --- |
| [#778](https://github.com/IsaiahCalvo/Plot/issues/778) | [Audit-UX] Walk import Leave out / 59-item Block list | medium |
| [#777](https://github.com/IsaiahCalvo/Plot/issues/777) | [Audit-UX] Opening another local job takes 4–7 s | medium |

Comment on [#749](https://github.com/IsaiahCalvo/Plot/issues/749): `/api/plots` has 4 jobs at first paint; Projects still empty; last-open restores the previous desk.

## Pass 4 (floor plan, messy Excel, pen/handles/zoom, competitors)

Local Nightly, same SHA. Jobs: **Audit Plan** (24-119, woodland PNG then demo PDF on B01) and **Audit Math**. Desktop 1440×900. Did not sign in. Walkthru clone 404. Survey guest blocks PDF, so Survey compare is source + Plot live video.

### Floor plan

| Action | ms | Result |
| --- | --- | --- |
| CLI place PDF `--fit` | 972 | printed 1/4"=1'-0" |
| CLI place PNG `--fit` | 914 | OK |
| CLI crop auto | 827 | honest: drawing fills the page |
| CLI crop `80,80,900,700` | — | OK |
| CLI rotate 90 on PNG | 1321 | wraps to `woodland-library.pdf` and turns |
| CLI scale two points 80' | 757 | 1"=17'-5 1/2" |
| UI place PNG | 1516 | slow |
| UI crop two corners | 992 | **entered Viewport** — [#781](https://github.com/IsaiahCalvo/Plot/issues/781) |
| UI calibrate 40' | 1868–2672 | snaps to 1/16"=1'-0"; form is clear |
| UI rotate on PNG | — | both 90° items grey, no toast — [#782](https://github.com/IsaiahCalvo/Plot/issues/782) |
| UI place PDF (different size) | 1818 | dialog **Keep 1/16" = 1'-0"?** / Fit and calibrate. Works as labeled |

Calibrate form: "Type the real length between the two points", Length, live Scale, Set scale. Good. Cover Place of a PNG is a site picture with an honest toast (do not file).

### Messy Excel

| Sheet | Result |
| --- | --- |
| Camera title + merged, Block Name on row 3 | FAIL Tag column — [#783](https://github.com/IsaiahCalvo/Plot/issues/783). Desk toast matches CLI (769 ms / 1957 ms) |
| Camera Cam ID / Room | FAIL, honest |
| Camera extra cols, good Block Name header | OK Updated 3 Blocks; extra cols skipped |
| Cable title, Cable Tag on row 2 | OK, skipped Foreman / Pull date |
| Cable Cable ID | FAIL, honest |
| BOM title then Item | OK, skipped Supplier / Lead weeks; section headers Blocks/Parts not matched |

### Pen, handles, zoom vs Survey

Live Plot vs Survey source. No live Survey/Walkthru video (Walkthru 404; Survey guest blocks PDF). Side-by-side: `pass4-parity-side-by-side.mp4`.

| | Plot live | Survey source |
| --- | --- | --- |
| Corners | 11 px circle, white / `#4a90e2` | `HANDLE_RADIUS` 5.5 (11 px across), same ring |
| Edge bars | 8 px white square (Rayon) | all primary handles 5.5 r |
| Rotate | 5.5 r | 5.5 r |
| Pen | P; stroke becomes a selected CAD shape | P; ink until picked |
| Highlighter | HL | H |
| Icons | Lucide (#742) | suite glyphs |
| Zoom menu | Fit Page / Fit plan / Fit width / height; presets to 400% | 4000% cap |
| Max zoom | Ctrl++ 2519% then steps **3000%** (`MAX_ZOOM` 30; 4000%@72dpi = 3000%@96dpi) | `ABSOLUTE_MAX_SCALE` 40 |
| Wheel | copied from Survey (`TRACKPAD_EXPONENT` 0.0125). Viewport: wheel zooms the plan, sheet % stays |

Comments on [#739](https://github.com/IsaiahCalvo/Plot/issues/739), [#743](https://github.com/IsaiahCalvo/Plot/issues/743), [#742](https://github.com/IsaiahCalvo/Plot/issues/742). Do not refile.

### Competitors (layout + BOM)

- **Bluebeam:** Plot clearer for shop-drawing Place / calibrate / crop / title block. Bluebeam clearer for Overlay/Compare and markup photos. Comment on [#758](https://github.com/IsaiahCalvo/Plot/issues/758).
- **System Surveyor:** Plot clearer on the architect sheet. SS clearer for device photos + auto BOM. Comment on [#761](https://github.com/IsaiahCalvo/Plot/issues/761).
- **D-Tools SI:** Plot clearer as one app (place → Camera/Cable/BOM/Labor). D-Tools clearer for Visio/AutoCAD-synced priced takeoff. Comment on [#762](https://github.com/IsaiahCalvo/Plot/issues/762).

### Recheck closed + timings

`gh issue list --state closed --label audit` still #32 / #585 / #694. None of this session’s `[Audit-]` issues closed. Nothing to reopen.

Open job still 4.2–4.5 s ([#777](https://github.com/IsaiahCalvo/Plot/issues/777)). Calibrate 1.9–2.7 s jank. Place PNG/PDF 1.5 / 1.8 s. Fit Page 0.57 s.

### Issues filed this pass

| Issue | Prefix | Severity |
| --- | --- | --- |
| [#783](https://github.com/IsaiahCalvo/Plot/issues/783) | [Audit-Feature] Camera Excel title row above Block Name | high |
| [#781](https://github.com/IsaiahCalvo/Plot/issues/781) | [Audit-UX] Crop plan two clicks enter Viewport | high |
| [#782](https://github.com/IsaiahCalvo/Plot/issues/782) | [Audit-UX] Rotate plan grey on PNG; CLI wraps to PDF | medium |

## Pass 5 (icons, first-run, shortcuts)

Empty jobs root on `:5174`. Desk icons/shortcuts on `:5173` Nightly. 1440×900. Did not sign in.

### Unlabeled icons

41 of 50 idle-desk buttons have no visible word. Rail and dock are icon-only; flyouts and the right-click menu have words. Snap is a magnet. Job card Share and Account are icon-only ([#755](https://github.com/IsaiahCalvo/Plot/issues/755) for the shared glyph). Filed [#786](https://github.com/IsaiahCalvo/Plot/issues/786) with a suggested-label table.

### First-run

They **can** make a first job. Empty Home: “No Projects yet” + New Project. Create **683 ms**. Toast “Created First Job · place the floor plan on B01” + drop zone + Next card. Good.

Confusing: empty Home first paint **4392 ms**; left nav Documents / Templates / Blocks / Typicals with no jobs; Job folder and Project name; Blank vs Job templates unexplained; Blocks pane opens after Create. Filed [#785](https://github.com/IsaiahCalvo/Plot/issues/785).

### Shortcuts

Alt Q / F1 / ? all open the sheet. F3 toggles Snap. Ctrl K opens Search. Ctrl G: “Pick something before you Group.”

Mismatches: Space listed as Repeat, live Space on Rectangle returns to Select. F2 opens Project settings. Alt ↓ listed only as terminal move. Sheet clips at 1440. Filed [#784](https://github.com/IsaiahCalvo/Plot/issues/784). Do not refile [#741](https://github.com/IsaiahCalvo/Plot/issues/741) (F3 vs Shift+S).

## Watch (3 h from pass 5)

Polling `origin/claude/gallant-brahmagupta-12ilw6` and issues #749–#786. Baseline SHA `85c5d4a9b`.

First poll (2026-12-07 04:57Z): tip moved to `59c57b9` **KAL-908 Plot layout: Cmd+0 anywhere, docked right rail, job tabs, matching bottom bars (#780)**. Rechecked live on `:5175`. Comments (keep open):

| Issue | After |
| --- | --- |
| [#749](https://github.com/IsaiahCalvo/Plot/issues/749) | Job tab names Plot Test; Home Projects still **Local drawings · 5 documents** |
| [#754](https://github.com/IsaiahCalvo/Plot/issues/754) | Phone File still clips Rename under the File tab |
| [#755](https://github.com/IsaiahCalvo/Plot/issues/755) | Share moved to tab strip; still the same share-nodes glyph |
| [#757](https://github.com/IsaiahCalvo/Plot/issues/757) | Phone still empty under a tiny sheet |
| [#760](https://github.com/IsaiahCalvo/Plot/issues/760) | File works after Viewport Done; Viewport banner still covers File |
| [#784](https://github.com/IsaiahCalvo/Plot/issues/784) | Ctrl+0/2/+ work after a dock click; Space still Finish, not Repeat |
| [#786](https://github.com/IsaiahCalvo/Plot/issues/786) | 43 of 59 unlabeled; new Toolbar size + Properties strip |

Cmd+0 claim of PR #780 holds locally. Watch ended 07:58Z. No further Nightly commits. No #749–#786 closed. Idle probe: Patching Schedule split grid, “Matches the plan,” Import/Export .xlsx; Apply is hidden while Excel agrees. No new issue.

## Not covered yet (later passes)

- Patching apply / column print
- Issue PDF contents (CJK already #732/#733; Rev 0/1 files exist, pages not visually read)
- Import field changes
- Visio stencil drag compare beyond Blocks
- Keyboard focus order, contrast, reduced motion
- Phone 430 File clip (390 only for File)
- Hatch, matchline, pathways, closets wall layout
- Cover / Legend / Drawing List beyond title-block fields
- Live Survey/Walkthru desk (Walkthru 404; Survey guest blocks PDF)
- Agent / AI (`plot` CLI vs desk) — out of this UI pass

## Feature quality notes for exports

Files written in `/opt/cursor/artifacts/audit-web-app/` during the walk (not committed): Plot Test.pdf, Plot Test.pptx, Plot Test Schedules.xlsx, Plot Test.plt backup, Test.kvjob. DXF needs the preview’s Export DXF button; the first walk treated that as “no download”.

## Do not refile

- #737 landscape Issue cut-off: fixed on this SHA locally
- #720 all tiles “Verkada”: not reproducing at 390×844
- #599 empty Projects wording: closed; #749 is the extra-click / Local drawings name
- DXF “no download” is the preview dialog, not a broken export
