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
