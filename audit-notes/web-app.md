# Plot web-app audit notes

Auditor pass on local Nightly. No product code. No PRs.

- Branch under test: `claude/gallant-brahmagupta-12ilw6` @ `85c5d4a9b` (#736 right panel is in)
- Notes branch: `audit/web-app`
- Evidence: `qa-evidence` `8cf7089be` under `evidence/audit-*`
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

## Not covered yet (next pass)

- Dark mode (settings click failed; File menu intercepted)
- Dock flyouts for Lines / Shapes / Annotate / Place / Modify / Edit / Sets
- Drop a device from the UI (CLI place of C + Typical A1 was a door typical; see #763)
- Floor plan Place / scale / crop
- Schedule Excel import / Patching apply / column print
- Issue PDF contents (CJK already #732/#733)
- Import a walk (.kvjob) and Import field changes
- Revisions after a second Issue (Rev 1 PDF beside the live set)
- Multi-user / Sign in / Copy to this computer (needs a local mock user, not production)
- D-Tools SI BOM sync compare
- Visio stencil drag compare beyond Blocks
- Keyboard focus order, contrast, reduced motion
- Phone 430 File clip (390 only for File)
- Hatch, matchline, pathways, closets wall layout
- Title block edit, Cover, Legend, Drawing List
- Agent / AI (`plot` CLI vs desk) — out of this UI pass

## Feature quality notes for exports

Files written in `/opt/cursor/artifacts/audit-web-app/` during the walk (not committed): Plot Test.pdf, Plot Test.pptx, Plot Test Schedules.xlsx, Plot Test.plt backup, Test.kvjob. DXF needs the preview’s Export DXF button; the first walk treated that as “no download”.

## Do not refile

- #737 landscape Issue cut-off: fixed on this SHA locally
- #720 all tiles “Verkada”: not reproducing at 390×844
- #599 empty Projects wording: closed; #749 is the extra-click / Local drawings name
- DXF “no download” is the preview dialog, not a broken export
