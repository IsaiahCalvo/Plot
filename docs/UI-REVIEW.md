# UI review

Skill: `~/.cursor/skills/gsd-ui-auditor/SKILL.md` (also read `~/.cursor/skills/gsd-ui-review/SKILL.md`).
Visual contract: `prototype/sheet-sketch.html` (from `origin/cursor/env-setup-docs-eae8`; not on this branch).
App: `http://127.0.0.1:5173`. Clicked every visible control at 1440×900 and 390×844 (Playwright + Chrome). Screenshots in `.planning/ui-reviews/` (gitignored).

## Pass A · 2026-08-26 · before KAL-487 restyle

**Overall:** 16/24. Clicked, did not only look.

| Pillar | Score | Evidence |
| --- | --- | --- |
| Copywriting | 4/4 | Empty desk is labeled `Create Project` / `Open` (`pass-a-metrics-desktop.json` `emptyText`). File names Create, Open, Rename, Save, Issue. No generic Submit / Click Here / OK. |
| Visuals | 2/4 | Empty desk has no `.paper` or `.desk-paper-ghost`. HUD is a 92×35 capsule at (674, 7) with `border-radius: 999px`. After Create, still a void plus an `Add Sheet` website button. With a Sheet, paper is 1278×852 and larger than chrome — that part matches the contract. Stencil is a floating rounded card, not a docked Visio rail. |
| Color | 2/4 | Live `--desk` is `#2b2620` / `rgb(43, 38, 32)`. Sketch is `#4a5060` slate + `#fbfaf6` paper + HUD `#111d`. Create / Add Sheet are website-blue islands in the brown void. Token `--paper` is `#ece7df` while the Sheet paints `#fbfaf7`. |
| Typography | 3/4 | Segoe UI. HUD ~0.76rem. `PLOT` is uppercase with `letter-spacing: 0.08em` and reads as a site wordmark, not a quiet tool-strip label. Sketch body is 12px / 1.35. |
| Spacing | 2/4 | Create/Open and File do not overlap (File 307×281 @454,46; actions clear). Page `overflow: hidden`, `scrollWidth` equals viewport. Empty desk still has no pad: two buttons float in a void. Stencil `Unplaced` is `position: sticky` with a transparent background, so it sits on Switch / WAP cards (`pass-a-stencil-empty-project-desktop.png`). |
| Experience | 3/4 | Every named control did something you can see at both viewports (File, Open, Create Project, Create, Save, Rename, Issue, Stencil, Close, Add Sheet, Select, Draw + 13 tools, Notes, Layers eye/lock, Stencil block, Sheets, More · Erase/Trim/Group/Ungroup/Duplicate, Schedules · camera/door/patching, Issue, + tab). No page scroll to reach tools. Experience cannot be 4: Stencil copy is unreadable where Unplaced overlaps the last Blocks. |

Click log: `.planning/ui-reviews/pass-a-click-log.md`.

### Top 3 fixes

1. **Empty desk must be a desk.** Put an Arch D paper ghost / pad under the empty actions so the window is slate + white paper, not a void with two website CTAs. Change `renderEmptyDeskActionsHtml` in `src/sheet/chrome-ui.ts` and style `.desk-paper-ghost` in `src/styles.css`. Keep `[data-empty-desk]` on the button cluster only so File cannot cover the actions.

2. **HUD must be a tool strip, not a 999px pill.** `src/styles.css` `.sheet-tools` is `border-radius: 999px` and `.desk-hud` is `align-items: center`. Use the sketch’s 8px strip (`padding: 7px 12px`, 12px type) and Acrobat density. Left-align on desktop so Plot/File is not a capsule hovering over copy.

3. **Match sketch color and dock Stencil.** Set `--desk: #4a5060`, paper `#fbfaf6`, HUD `rgba(17,17,17,0.87)`. Dock `.stencil-rail` to the left edge. Give `.unplaced` an opaque HUD fill (and scroll padding) so Unplaced cannot sit on Blocks.

## Pass C · 2026-08-26 · after KAL-487 restyle

**Overall:** 22/24. Clicked again at both viewports. `.planning/ui-reviews/pass-c-click-log.md` is a clean pass. Nothing dead. File does not cover Create/Open. No page scroll.

| Pillar | Score | Evidence |
| --- | --- | --- |
| Copywriting | 4/4 | Same labeled controls. Empty desk still says Create Project / Open / Add Sheet. |
| Visuals | 3/4 | Empty desk now has an Arch D ghost (736×491 desktop, 363×242 phone). HUD radius is 8px, not 999px, left-aligned at (7, 6). Stencil is a 208px left rail. Layers is name / eye / lock. Remaining gap: with only Plot + File the strip is still a small chip; Create / Open still look like web buttons sitting on the pad. |
| Color | 3/4 | Live `--desk` is `#4a5060`. Paper / ghost is `#fbfaf6`. HUD is `rgba(17,17,17,0.87)`. Accent is reserved for Create / Add Sheet / primary File Create. Sketch match. Residual: those two CTAs still read as a website landing pair. |
| Typography | 4/4 | HUD 12px Segoe. Plot is no longer uppercase shouting. |
| Spacing | 4/4 | Create/Open clear of HUD. File 307×281 @12,50 does not cover the button cluster. Phone title-strip ghost is hidden so Open does not sit on the frame line. Unplaced well is opaque. |
| Experience | 4/4 | Every visible control did something at 1440×900 and 390×844: File, Open, Create Project, Create, Save, Rename, Issue, Stencil, Close, Add Sheet, Select, Draw + 13 tools, Notes, Layers eye/lock, Stencil block, Sheets, More · Erase/Trim/Group/Ungroup/Duplicate, Schedules · camera/door/patching, Issue, + tab. |

### Pass A → Pass C

| Pillar | A | C |
| --- | --- | --- |
| Copywriting | 4 | 4 |
| Visuals | 2 | 3 |
| Color | 2 | 3 |
| Typography | 3 | 4 |
| Spacing | 2 | 4 |
| Experience | 3 | 4 |
| **Total** | **16** | **22** |

## Pass D · 2026-08-26 · KAL-488 empty desk is Create and Open

**Overall:** 23/24. Clicked every empty-desk control at 1440×900 and 390×844 (Playwright + Chrome). Create Project opened its own paper dialog. Open opened a PLT list. File was gone on the empty desk and came back after a Project with Save / Rename / Issue / Open another.

| Pillar | Score | Evidence |
| --- | --- | --- |
| Copywriting | 4/4 | Empty desk is labeled `Create Project` / `Open` (`kal-488-metrics-desktop.json` `empty.copy`). Create dialog is Job folder, Project name, Create, Cancel. Open empty state says `No PLTs yet. Create a Project to start one.` File after a Project says Save, Rename, Issue, Open another — no Job folder. |
| Visuals | 3/4 | Paper ghost is the focal point (736×491 desktop, 363×242 phone). Desktop HUD is Plot only, 72×33 @7,6. Phone now shows Plot on the empty desk (379×31). Residual: the phone empty HUD is a full-width strip for one word; Create / Open still read as a website pair on the pad. |
| Color | 4/4 | Accent is Create Project and Create only. Desk `#4a5060`, paper `#fbfaf6`, dialog card matches paper. File popover stays on HUD ink after a Project exists. |
| Typography | 4/4 | HUD 12px Segoe. Dialog title 1.05rem. Labels 0.8rem. No shouting wordmark. |
| Spacing | 4/4 | Create 120×31 @596,436 and Open clear of the HUD. No page scroll (`scrollWidth` equals viewport). Dialogs sit on the paper (Create 416×244 desktop / 358×244 phone). |
| Experience | 4/4 | Clicked File-absence, Create Project, Open, Create (empty fields), Create (real job), File, Open another at both viewports. Create Project did not open File. Open did not open Create. File after a Project is not a second Create. Cancel and required-field errors work. |

Click log: `.planning/ui-reviews/kal-488-click-log.md`.

### Top 3 leftover (not blocking KAL-488)

1. **Phone empty HUD is a full-width strip for Plot.** `src/styles.css` stretches `.desk-hud` on `max-width: 720px`. Keep Plot as the name; do not bring File back.
2. **Create / Open still look like website CTAs on the pad.** Same leftover from pass C. They are now the only first-page actions, which is the point of this ticket.
3. **File after a Project is still a dark HUD popover.** That is correct: it is Save / Rename / Issue / Open another, not a file picker.

## Pass E · 2026-09-01 · KAL-489 title strip + viewport + underlay flash

**Overall:** 22/24. Clicked at 1440×900 and 390×844 (Playwright + headed Chrome). Proved title strip structure, Line-tool dblclick into viewport, Esc after HUD stole focus, and underlay DOM stability across click/drag/scroll/draw. Artifacts: `/opt/cursor/artifacts/kal489-*`, walkthrough `kal489-title-viewport-underlay-walk.mp4`.

| Pillar | Score | Evidence |
| --- | --- | --- |
| Copywriting | 4/4 | Empty Create still rejects blank name. Title strip shows Systems Description, Sheet in Set, Drawing Size/Number/Scale, REVISION, EASTERN DATACOMM contact — not old SVG labels Project/Address/Legal. |
| Visuals | 4/4 | Live strip is HTML `tb-inner` / `tb-main` / `tb-brand` (rotated), logo + meta/project/blank/rev. Close-up `kal489-title-closeup-desktop.png`. No stacked SVG labeled boxes. |
| Color | 4/4 | Strip ink `#111` on white panels, brand panel matches main border radius 0.25in. Desk slate unchanged. |
| Typography | 4/4 | Arial/Helvetica sizes from the designed strip (lab ~12.9pt, vals larger). Readable when zoomed on the strip. |
| Spacing | 3/4 | Strip panels and brand gap 0.14in. Phone residual: bottom underlay HUD still covers a lot of the paper (`kal489-title-strip-phone.png`). |
| Experience | 4/4 | Dblclick with Line selected enters `data-focus="viewport"` + `.viewport-hit.is-live`. Esc after opening More returns to sheet (fixed in `bindGlobalKeys`). Same `[data-underlay]` node keeps `data-underlay-key` and `data-prove-id` across paints. |

Click log: `/opt/cursor/artifacts/kal489-prove-log.json`.

### Top 3 leftover (not blocking KAL-489)

1. **Phone bottom underlay HUD still eats paper.** Same long-standing chrome density issue; not a flash or title-structure bug.
2. **Old `prototype/sheet-sketch.html` on historical commits is a different vertical title block.** Live contract is the `tb-*` CSS/HTML now in `src/styles.css` + `src/sheet/title-block.ts`.
3. **CONTEXT.md still says the title block is drawn as SVG.** Glossary lag only; do not rewrite KAL-458 in this ticket.
