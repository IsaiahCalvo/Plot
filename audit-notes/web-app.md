# Plot web-app audit notes

Auditor pass on local Nightly. No product code. No PRs.

- Branch under test: `claude/gallant-brahmagupta-12ilw6` @ `59c57b9` (PR #780 layout; pass 5 desk was `85c5d4a9b`)
- Notes branch: `audit/web-app`
- Evidence: `qa-evidence` `fff3a7174` tick 2; `1498856a9` pass 6; watch `2084fe7f3`; pass 5 `a1a448fb7`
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

## Pass 6 (watch 2 + takeoff / pens / zoom / undo / 52-page PDF / export / a11y)

Second 3-hour watch started 07:59Z on Nightly `59c57b9`. No new Nightly commit on the first tick. Closed none of #749–#790 (no before/after proof). Recheck comments: [#749](https://github.com/IsaiahCalvo/Plot/issues/749), [#781](https://github.com/IsaiahCalvo/Plot/issues/781), [#786](https://github.com/IsaiahCalvo/Plot/issues/786).

Local Nightly `:5175` `?nightly=1`, 1440×900 and 390×844. Did not sign in.

### Competitors (public docs, not a live Bluebeam/Procore seat)

Bluebeam Count + Markups List totals quantities and exports CSV/PDF. Length/Area/Volume are structured rows. Procore pins Punch on a drawing and has personal vs published markup. Plot Annotate flyout: Dimension, Callout, Text, Measure — no Count. “Count these cameras” is place each Block, then Block Count / BOM, not a markup count. Filed [#793](https://github.com/IsaiahCalvo/Plot/issues/793). Not a refile of #758 overlay or #762 D-Tools.

### Pens and handles vs Survey / Walkthru

Plot rectangle selection kit: edge pills 28×8, coarse pads ~44×44, corners 11×11 (matches `handle-kit.ts` KIT / Survey padCoarse 44). Drawing the rectangle put the blue Viewport HUD around the sheet (same two-camera trap as Crop, [#781](https://github.com/IsaiahCalvo/Plot/issues/781)).

Live suite: Survey `kalvoe.com` 200 in 2841 ms, then a sign-in wall plus empty Documents (no guest pen). Walkthru 200 in 2749 ms; “Try it with no account” is Mark up a PDF with no pens until a file is uploaded. Did not sign in. Source parity from pass 4 still holds.

### Zoom

Idle rAF 61 FPS (avg 16.3 ms). Ctrl+0 / 1 / 2 / + still run after a dock click (PR #780). Wheel-on-Home from the first probe was invalid (Tab had left the desk). Zoom-to-cursor missed the device (x,y 0). Phone 390 still empty under the sheet (#757). Pinch needs a real touch surface.

### Undo after save and reload

Ctrl+Z removed the rectangle (~200 ms). Ctrl+Y restored it. Ctrl+S, reload: rectangle still there. Ctrl+Z after reload does nothing. Session-only vs #771 file copies. Filed [#791](https://github.com/IsaiahCalvo/Plot/issues/791).

### 52-page PDF

`big-52-sheet.pdf` (52 pages, 17 KB text). Picker 837 ms, 52 thumbs, “Pick the one to place.” Place page 1 1887 ms. Heap ~290 MB unchanged (tiny file). No Place all. Filed [#792](https://github.com/IsaiahCalvo/Plot/issues/792).

### Export vs screen

xlsx 246 ms `Plot Test Schedules.xlsx`. Screen Patching: Tag C-1-01, Description empty, Page B01, Location Lobby, Cable L, Typical A1. Excel Patching columns A–L stop at MAC; row Description is Camera; Cable and Typical missing. Filed [#794](https://github.com/IsaiahCalvo/Plot/issues/794).

Issue PDF `Test Rev 0.pdf` 436 ms, 3 pages. Title block Plot Test / B01 / NTS / Rev 0 12/07/26 Submittal. Underlay “Sheet 01 of 52”. Tags C-1-01 L A1 print. Issue PDF Patching also shows Description Camera and Typical A1 (no Cable column).

### Accessibility

24 Tabs from the desk: first stop is the Home tab; further Tabs walk Home Projects / Documents / Typicals. The drawing never gets the keys. 67 unlabeled visible buttons; nine have neither aria-label nor data-tip. Focus ring `outline solid 2px rgb(75, 75, 75)`. Filed [#795](https://github.com/IsaiahCalvo/Plot/issues/795). Related #786.

Evidence: `https://github.com/IsaiahCalvo/Plot/blob/1498856a93d2fd89b20fccf7900a5d7ef73dd40c/evidence/audit-web-app/pass6/`

### Watch tick 2 (Walkthru guest + in-session undo)

Nightly still `59c57b9`. Closed none.

Walkthru guest, no account: opened the same 52-page PDF as **1 / 52** with Draw (Basic / 3 pt / 100%) and Measure (2 pt Solid). Upload 3512 ms. Plot Place is still one page. Filed [#796](https://github.com/IsaiahCalvo/Plot/issues/796). Comment on [#792](https://github.com/IsaiahCalvo/Plot/issues/792).

Plot in-session undo: pen 8→9→8 (226 ms), line 8→9→8 (228 ms), rectangle 8→9→8 (222 ms). Pen also entered Viewport ([#781](https://github.com/IsaiahCalvo/Plot/issues/781)). Visible dock faces at 1440: pan, select, wall, line, rectangle, dimension, move, trim (text sits in the Annotate flyout).

Tick-2 evidence: `https://github.com/IsaiahCalvo/Plot/blob/fff3a71745a1065974c0f4e918d38ec855fb82cb/evidence/audit-web-app/pass6/`

### Watch tick 3 (Patching Apply + phone 430 File)

Nightly still `59c57b9`. Closed none of #749–#796.

Changed the job Excel Description to “Lobby camera — site note” and IP to 10.1.1.9. Patching then showed green **Matches the plan.** and orange **Your job Excel has edits Plot lacks** plus **Apply Excel edits** at once. Grid Description and IP still blank. Apply 1268 ms filled both and toasted “Imported from Excel. Updated 1 Block.” Filed [#799](https://github.com/IsaiahCalvo/Plot/issues/799). Not a refile of #794.

Phone 430×932 File: Rename sits under the tab bar. Comment on [#754](https://github.com/IsaiahCalvo/Plot/issues/754). Same as 390.

Tick-3 evidence: `https://github.com/IsaiahCalvo/Plot/blob/9365b7a6e7f0815bb8c01e2a4a391ddc800cb1af/evidence/audit-web-app/pass6/`

### Watch tick 4 (sheet switch, title block, matchline)

Nightly still `59c57b9`. Closed none.

Sheet switch B01→G01 457 ms, G01→L01 464 ms, L01→B01 436 ms. G01 and L01 still show Next **Set the scale on B01**. Filed [#801](https://github.com/IsaiahCalvo/Plot/issues/801). Title block double-click opens Title block mode (728 ms). Matchline two clicks entered Viewport — comment on [#781](https://github.com/IsaiahCalvo/Plot/issues/781). Hatch exists in the Shapes flyout.

Tick-4 evidence: `https://github.com/IsaiahCalvo/Plot/blob/c6656285967147b72ffd4df832b8c35301be68e4/evidence/audit-web-app/pass6/`

### Watch tick 5 (front Pages, Snap, hatch, F2)

Nightly still `59c57b9`. Closed none.

F3 Snap `aria-pressed=true`. Hatch filled a rectangle and entered Viewport — comment on [#781](https://github.com/IsaiahCalvo/Plot/issues/781). F2 edited the B01 tab name, not Project settings — comment on [#784](https://github.com/IsaiahCalvo/Plot/issues/784). Add front Pages (Cover / Legend / Drawing List) is not on the Page card or More about this Page; did not reach the Project window this tick.

Tick-5 evidence: `https://github.com/IsaiahCalvo/Plot/blob/f2c259c0f26fbabb4e7ff7424692bb673681a062/evidence/audit-web-app/pass6/`

### Watch 2 close (10:59Z)

Wall 07:59–10:59Z. Nightly stayed `59c57b9`. Closed none of #749–#801 (no new commit, no before/after proof). New issues this watch: #791–#796, #799, #801. Comments on #749, #754, #781, #784, #786, #792.

### Watch 3 tick 1 (11:03–11:14Z)

Nightly still `59c57b9`. Poller 10 min. Closed none. Local two Playwright contexts (no Vault sign-in). Evidence `https://github.com/IsaiahCalvo/Plot/blob/985ab3577d618465ba17d52af2602688ecb7ca36/evidence/audit-web-app/watch3/`

| Probe | Result | Issue |
| --- | --- | --- |
| Two browsers same job | Both stay `saved` editors. A toasts **Outside edit** (~1–3 s). No Take over / presence. Open 11218 ms. | [#805](https://github.com/IsaiahCalvo/Plot/issues/805) |
| Share / Viewer vs Editor | **Sign in to share…** then Kal Voe dialog. Did not sign in. Viewer/revoke not live. | comment [#776](https://github.com/IsaiahCalvo/Plot/issues/776) |
| Mobile 390 / 430 place → schedule → export | Open 3717 / 3906 ms. Tap Block then sheet selects Viewport. No Camera grid. File has Export nested. Empty sheet still #757. | [#803](https://github.com/IsaiahCalvo/Plot/issues/803) |
| Competitor layout (D-Tools / System Surveyor / Bluebeam) | Plot already has riser, cones, BOM, cables. New gap: Bluebeam VisualSearch. Not #758/#761/#762/#793. | [#807](https://github.com/IsaiahCalvo/Plot/issues/807) |
| First-run no PDF | New Project 2101 ms. Empty desk drop zone + Next Place the floor plan. Home still lists Documents/Templates/Blocks. | comment [#785](https://github.com/IsaiahCalvo/Plot/issues/785) |
| Corrupt / password / huge / image | Corrupt 1838 ms and password 1808 ms: same **Plot can't read that PDF**. PNG 2508 ms placed (by design). 150 MB Place 70034 ms, no progress, then Viewport. | [#802](https://github.com/IsaiahCalvo/Plot/issues/802) [#804](https://github.com/IsaiahCalvo/Plot/issues/804) |
| Print 11x17 vs Arch D | 1224×792 pt (17×11 in, 2975 ms) and 2592×1728 pt (36×24 in, 2505 ms). Drawing Size matches. Scale NTS so accuracy N/A. Camera Schedule headers wrap. Revision `B-PA...` is warned. | [#806](https://github.com/IsaiahCalvo/Plot/issues/806) |

Comments also on [#757](https://github.com/IsaiahCalvo/Plot/issues/757), [#754](https://github.com/IsaiahCalvo/Plot/issues/754), [#784](https://github.com/IsaiahCalvo/Plot/issues/784), [#781](https://github.com/IsaiahCalvo/Plot/issues/781). Watch 3 poller still running until ~14:03Z.

## Not covered yet (later passes)

- Patching Apply when Excel disagrees
- Import field changes
- Visio stencil drag compare beyond Blocks
- Phone 430 File clip (390 only for File)
- Hatch, matchline, pathways, closets wall layout
- Cover / Legend / Drawing List beyond title-block fields
- Live Survey/Walkthru pens (guest walls; no sign-in)
- Heavy raster 50-page PDF memory (this 52-page file is 17 KB text)
- Agent / AI (`plot` CLI vs desk) — out of this UI pass

## Feature quality notes for exports

Files written in `/opt/cursor/artifacts/audit-web-app/` during the walk (not committed): Plot Test.pdf, Plot Test.pptx, Plot Test Schedules.xlsx, Plot Test.plt backup, Test.kvjob. DXF needs the preview’s Export DXF button; the first walk treated that as “no download”.

## Do not refile

- #737 landscape Issue cut-off: fixed on this SHA locally
- #720 all tiles “Verkada”: not reproducing at 390×844
- #599 empty Projects wording: closed; #749 is the extra-click / Local drawings name
- DXF “no download” is the preview dialog, not a broken export
