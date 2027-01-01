# Right rail research: how busy apps avoid a scrolling properties panel

Date: 2026-10-07. Read-only research for Plot's right rail. No repo files changed.

## The problem in one paragraph

Plot's right rail (`src/shell/context-rail.ts`, `src/shell/selection-panel.ts`) stacks Selection, Modify, Style or Properties, Network, plus the old spec's Layers / Notes / Schedules tabs under it (`docs/ui/design-spec-v2.md` §2.5 says Selection "grows to content, max 50% of rail height, then scrolls" and the tab body uses a "native scrollbar"). So there are two scroll areas in one rail, and anything below the fold is invisible. Isaiah wants no scrolling, and he does not want Photoshop-style dockable tab groups or AutoCAD-style floating palettes.

## What each app does

### Design tools

**Figma (UI3).** One right panel, organised by the current selection, with a header row of actions that change with the selection ([Figma Help: Navigating UI3](https://help.figma.com/hc/articles/23954856027159); [925 Studios breakdown](https://www.925studios.co/blog/figma-design-breakdown)). Panels are resizable and collapsible, and **Minimize UI** (Shift+\\) hides both side panels; when you then select something, the properties panel comes back on its own ([Figma Help](https://help.figma.com/hc/articles/23954856027159)). Rare settings hide behind small icons and "more" menus.
- Praise: less noise, more canvas.
- Complaints: the panel is "not easy to scan", boolean ops moved into a "more" menu users could not find, X/Y and W/H split into two sections, type too small ([Figma forum UI3 feedback](https://forum.figma.com/share-your-feedback-26/ui3-feedback-3058/index8.html); [UI3 properties panel gripes](https://forum.figma.com/archive-21/ui3-properties-panel-gripes-8217)). Users also ask that collapsed sections stay the way they left them ([feature request](https://forum.figma.com/suggest-a-feature-11/keep-collapsible-properties-expanded-or-collapsed-14282)), and to drop the scrollbar when nothing needs scrolling ([request](https://forum.figma.com/suggest-a-feature-11/u13-remove-scroll-bar-on-right-panel-when-no-need-to-scroll-16517)).
- Lesson: hiding things behind icons saves room but kills discovery. Hide only rare things, and label the way in.

**Framer.** Same model as Figma: one right panel for the selection, optional groups (effects, component properties) start empty and you add them with a "+" button ([Framer: all new effects](https://www.framer.com/updates/all-new-effects); [component properties walkthrough](https://www.temperstack.com/learn/framer/customize-component-properties/)). An unused group costs one header row, not a block of empty fields.

**Sketch (Copenhagen, 2025).** The Inspector was fully rewritten. The team tried floating and glass inspectors and chose fixed sidebars because they "felt less distracting" on a canvas. Old popovers became separate floating panels for colour, and number fields can be scrubbed by dragging ([Sketch: a tour of Copenhagen](https://www.sketch.com/blog/a-tour-of-copenhagen/); [changelog](https://www.sketch.com/changelog/copenhagen/); [AlternativeTo summary](https://alternativeto.net/news/2025/10/sketch-launches-new-beta-with-redesigned-ui-rebuilt-inspector-and-improved-layer-management)).
- Lesson: keep the rail fixed; push the big editors (colour pickers) out into a popover so they do not push everything else down.

**Penpot.** Right sidebar has a Design tab and an Inspect tab. In Design, "some properties are always present (size, position), while others are optional (stroke, shadow, blur…)", and optional ones show only as a header with "+" until used ([Penpot interface tour](https://help.penpot.app/user-guide/the-interface/); [Inspect](https://help.penpot.app/user-guide/inspect)).

**Rayon (Plot's chrome model).** From Rayon's own docs ([docs.rayon.design, interface and changelog](https://docs.rayon.design/llms-full.txt)) and Plot's live study (`docs/research/rayon-live-study.md`):
- Right side is **only** the properties panel: Model and Canvas when nothing is selected, then sections for the selection (Selection, Modify, Shapes/Annotations style, Properties, Custom properties). While a draw tool is armed it switches to a **Command** section with the active layer and active style.
- Every list-type panel (Layers, Blocks, Styles, Pages, Tables, Properties, Comments) lives on the **left**, opened one at a time from an icon column, with shortcuts Alt+1 to Alt+6 and Alt+0 to collapse.
- A **quick action bar** "shows up each time you select something" with align, rotate, flip, delete, hide and lock. Later the properties panel also gained quick actions, show/hide and lock.
- A **command bar** holds the long tail: "Actions like aligning, copying etc, can be found through the command bar."
- Sections have chevrons; Rayon does still scroll its right panel on long selections (Radix ScrollArea, measured in the live study).
- Lesson: Rayon keeps the right rail to one job (this selection). It does not put Layers or Schedules there.

**Canva.** No properties side panel at all for most edits. A toolbar above the canvas "changes depending on what you click": text settings for text, image options for images, page options for the background. Position and layer order open in a side panel only when you ask ([Enterprise Nation: using the Canva editor](https://learn-something.enterprisenation.com/learn-something/how-to-use-the-canva-editor); [NSW Education: Canva editing tools](https://education.nsw.gov.au/teaching-and-learning/technology-for-learning/resources/professional-learning-resources/canva-for-education/canva-foundations/transcript-canva-editing-tools)). Built for non-designers, and it works for them.

**Affinity Designer 2.** A **context toolbar** under the main toolbar shows options for the current tool and selection. Studio panels dock on the right, and **Studio Presets** save named panel layouts ([Affinity Help: customizing the workspace](https://affinity.help/designer/en-US.lproj/pages/Workspace/customizingWorkspace.html); [Tuts+ interface tour](https://design.tutsplus.com/tutorials/affinity-designer-2-get-to-know-the-interface--cms-108766)). Presets are a power-user tool; a new user still faces many panels.

**Adobe Illustrator.** The **Properties panel** "shows the most important controls based on your current selection or tool", with a Quick Actions section and an ellipsis "more options" button that opens the full panel for that topic ([Adobe: Properties panel](https://helpx.adobe.com/illustrator/using/properties-panel.html); [Adobe Learn](https://www.adobe.com/learn/illustrator/web/basics-essentials-workspace-illustrator)). Since 2024 a floating **Contextual Task Bar** near the selection gives "the most relevant next actions"; you can move, pin or hide it ([Adobe: contextual task bar](https://helpx.adobe.com/ph_fil/illustrator/desktop/get-started/learn-the-basics/contextual-task-bar-overview.html)). Long-time users pushed back: "I hate this contextual task bar… I want my properties back across the top" ([Adobe community thread](https://community.adobe.com/t5/illustrator-discussions/i-hate-this-contextual-task-bar-in-v27-9-on-illustrator-amp-i-want-my-properties-back-across-the-top/m-p/14085860/highlight/true)). The complaint is that it covers artwork and moves around.

**Photoshop (the thing to avoid).** Dozens of dockable, tabbed panels. Even teaching sites open with "with so many panels… it can seem a bit overwhelming", and the usual fix is to hide most of them ([Photoshop Essentials: managing panels](https://www.photoshopessentials.com/?p=19014); [Shutterbug: simplify Photoshop](https://www.shutterbug.com/node/588231)).

### CAD, BIM and markup

**AutoCAD.** Three layers of the same idea:
- The full **Properties palette** (long, grouped, collapsible categories) ([Autodesk Help: Properties palette](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-LT/files/GUID-0AA644F1-1165-492F-A4D1-3EDA8598C644.htm)).
- **Quick Properties**: a small floating box near the selection with a hand-picked subset of properties per object type, plus **rollover tooltips** that show values on hover ([About customizing Quick Properties](https://help.autodesk.com/cloudhelp/2018/ENU/AutoCAD-LT/files/GUID-24739CA8-6441-4614-825D-89737967D631.htm); [About rollover tooltips](https://help.autodesk.com/cloudhelp/2018/ENU/AutoCAD-LT/files/GUID-B9D65044-094E-45CC-80AA-319CCBF0B522.htm)).
- **Ribbon contextual tabs**: select a hatch and a Hatch Editor tab appears; edit text and a Text Editor tab appears ([Hatch Editor contextual tab](https://help.autodesk.com/cloudhelp/2026/ENU/AutoCAD-LT/files/GUID-B3FF6503-8FFB-4F1A-A603-52A6408F0D66.htm); [contextual tab states](https://help.autodesk.com/cloudhelp/2018/ENU/AutoCAD-LT/files/GUID-46187AC0-F25B-4A19-8E95-1722D780596F.htm)).
- Complaint: the popups surprise people and get in the way ([CAD Notes: AutoCAD popups that may confuse you](https://www.cad-notes.com/autocad-popups-that-may-confuse-you/)). Workspaces and tool palettes are powerful but are setup work.
- Lesson: the curated short list (Quick Properties) is the part worth copying, not the floating window.

**Revit.** A Properties palette with a **Type Selector** at the top whenever a placing tool is active or elements of one type are selected; a contextual **Modify | <thing>** ribbon tab holds the actions. You can even pin the Type Selector onto the ribbon ([Autodesk Help: Properties palette](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-GetStarted/files/GUID-A764EA7A-FE26-469B-857C-F3A70812FC34.htm); [Type Selector](https://help.autodesk.com/cloudhelp/2023/ENU/Revit-GetStarted/files/GUID-2EC56489-AFA3-4593-B161-BEC461FC8E27.htm)). Properties are values; actions are on the ribbon, not in the palette.

**Microsoft Office ribbon (origin of contextual tabs).** Jensen Harris's argument for contextual tabs: "you don't have to scrounge through hundreds of disabled commands when you aren't working with an object" ([Wikipedia: Ribbon](https://en.wikipedia.org/wiki/Ribbon_(user_interface)); [Jensen Harris blog archive](https://learn.microsoft.com/id-id/archive/blogs/jensenh)).

**Bluebeam Revu.** A dynamic **Properties toolbar** under the menu shows "the most commonly used properties for a selected markup"; the full Properties panel is optional. Panels open from **panel access bars** that can auto-hide; **Profiles** save whole layouts per role ([Bluebeam: navigate and customize the interface](https://support.bluebeam.com/revu/subscription/navigate-and-customize-the-interface-21.html); [Customizing markups](https://support.bluebeam.com/online-help/revu20/Content/RevuHelp/Tutorials/Customizing-Markups.htm); [Novedge: profiles](https://novedge.com/blogs/design-news/bluebeam-tip-save-bluebeam-revu-workspace-layouts-with-profiles)). Construction users live in Bluebeam; the toolbar-for-common, panel-for-rest split is familiar to them.

**Visio.** The **Format Shape** task pane opens only when you ask (right-click > Format Shape), docked right, with two tabs: Fill & Line, Effects ([Microsoft Support: format a shape in Visio](https://support.microsoft.com/en-us/visio/format-a-shape-in-visio)). Everyday formatting stays on the ribbon.

**SketchUp (Windows).** The **Default Tray** holds Entity Info, Materials, Components, Layers and so on as panels you expand and collapse by clicking the header; a pinned tray can auto-hide and slide out on hover ([SketchUp forum: tray collapse](https://forums.sketchup.com/t/shortcut-to-close-panel-tray/121640); [default tray](https://forums.sketchup.com/t/beginner-how-do-i-get-the-default-tray/56813)). Users report Entity Info getting cut off at the bottom when several panels are open ([forum](https://forums.sketchup.com/t/attributes-button-in-entity-info-window-not-showing-bottom-section-cut-off/65462)) — the exact failure Isaiah describes.

**Onshape and Fusion 360.** No permanent properties rail for features. Picking a tool opens a **feature dialog** for that one task, with blue-highlighted fields that fill from what you click, a grey instruction line, and a checkmark to finish ([Onshape Help: dialogs](https://cad.onshape.com/help/Content/Home/dialogs.htm); [feature basics](https://cad.onshape.com/help/Content/feature-basics.htm)). Fusion adds the **S key** search box at the cursor and a right-click **marking menu** ([Autodesk: the S key](https://www.autodesk.com/products/fusion-360/blog/quick-tip-the-s-key/); [Noble Desktop](https://www.nobledesktop.com/learn/cad/efficient-tool-access-in-fusion-360-marking-menu-toolbox-and-customization)).

**Procreate.** One top bar and a small side slider bar; a four-finger tap hides everything. Reviewers praise how calm it is but note a learning curve because tools are hidden ([Procreate Handbook: interface](https://help.procreate.com/procreate/handbook/interface-gestures/interface); [Pratt IXD critique](https://ixd.prattsi.org/2025/09/design-critique-procreate-ipad-app/)).

### Diagram and whiteboard

**draw.io.** Right **Format panel** with tabs: Diagram (nothing selected), then Style, Text, Arrange for a selection. It can be minimised or closed (Ctrl+Shift+P) ([draw.io: format panel](https://www.drawio.com/docs/manual/editor/panels/format-panel/); [Arrange tab](https://www.drawio.com/docs/manual/editor/panels/arrange-tab/)). Tabs keep each page short but split one object's settings across three places.

**tldraw.** A tiny style panel shows only the styles of the selection or the current tool (colour, fill, dash, size, font), shows "mixed" when values differ, and remembers the last value for the next shape ([tldraw: styles](https://tldraw.dev/sdk-features/styles); [custom style panel](https://tldraw.dev/examples/ui/custom-style-panel)). Fewer than ten controls in total by design.

**Excalidraw.** A short shape-properties panel on the left shows only for a selection; the 2025 compact and mobile layouts moved rarer actions into a popover ([Excalidraw commit: compact layout #9910](https://gitea.maison43.duckdns.org/gilles/excalidraw/src/commit/204e06b77bf7b592e29891160b775df33399ff4d); [mobile layout #9996](https://gitea.maison43.duckdns.org/gilles/excalidraw/src/commit/416e8b3e421971bf2162cb78a2dee7bbc6dabb23)).

**Miro.** No properties rail. Click an object and "a contextual toolbar appears next to" it with its basic properties; mixed values read "Varies" ([Miro community](https://community.miro.com/ask-the-community-45/how-do-i-move-the-selection-tool-8784); [Miro Help](https://help.miro.com/hc/articles/360017572094)). Complaints: you cannot move it, and it pops up when you only meant to drag ([idea: hide context menu](https://community.miro.com/ideas/hide-view-object-context-menu-15783); [thread](https://community.miro.com/ask-the-community-45/can-no-longer-quickly-move-object-without-it-showing-as-selected-and-context-menu-appearing-17327)).

### The research rule underneath all of it

Nielsen Norman Group on progressive disclosure: show "only a few of the most important options" first, put the rest behind a clearly labelled control with strong scent, and do not go past **two levels** because "users often get lost" ([NN/g: progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/)).

## Six patterns that could fit Plot

### 1. One-job rail with a row budget

**How it works.** The right rail shows only the thing you selected (or, with nothing selected, the Sheet; with a tool armed, what that tool will draw). Lists that are not "this selection" (Layers, Notes, Schedules) leave the right rail. Each selection kind gets a fixed, ranked field list that must fit a row budget. Optional groups (Arrowheads, Network, Custom fields) show as one header row with a "+" until used.
**Who does it.** Rayon (right = properties only, lists on the left), Figma, Penpot ("+" for optional groups), Framer, tldraw.
**For a contractor.** Pro: one place, same spot every time, nothing to arrange. Con: someone has to decide which fields are "first"; a wrong cut hides a field he needs (the Figma boolean complaint).
**Why no scrolling.** It is a budget, not a hope. At Rayon's 34px row pitch, a 1366 x 768 laptop in a browser leaves about 550px of rail, so about 14 rows including section headers. Test it: for every selection kind, `props-body.scrollHeight <= clientHeight` at 1366 x 768.
**Effort.** Small to medium. Mostly cutting and ranking in `selection-panel.ts`, plus moving the three tabs (see pattern 3) and one Playwright check.

### 2. Selection bar near the object (actions off the rail)

**How it works.** When you select something, a small bar of icon buttons appears just above or below it on the canvas: rotate 90, flip, align and distribute (multi-select), lock, hide, delete, plus one or two verbs that matter for that kind (for a Device: "Change block", "Set typical"; for the Underlay: "Calibrate"). Values stay in the rail; verbs go on the bar.
**Who does it.** Rayon's quick action bar, Illustrator's Contextual Task Bar, Miro, Canva (top-of-canvas version), Bluebeam's Properties toolbar, Revit's Modify tab (ribbon version).
**For a contractor.** Pro: the action is where his eyes already are; it matches what he has seen in Canva, Bluebeam and phone photo apps. Con: a bar that covers the drawing or jumps around annoys people (Illustrator and Miro complaints). Fix that by anchoring it to a fixed spot (top of the selection box, flipped below when near the edge), not following the mouse, and hiding it while dragging.
**Why no scrolling.** It removes the whole Modify section (rotate, flip, align, lock, delete rows) from the rail, which is 3 to 5 rows per selection.
**Effort.** Medium. One positioned component tied to the selection box and camera; reuses existing commands.

### 3. One left panel at a time from an icon column

**How it works.** Layers, Notes, Schedules (and Stencil, Sheets) are icons in a thin column on the left. Click one and its panel opens; click another and it replaces the first. Never two stacked, never floating, never tabs inside tabs. Keyboard: Alt+1, Alt+2, and so on; Alt+0 folds it.
**Who does it.** Rayon (Alt+0 to Alt+6, exactly this), Bluebeam panel access bars, VS Code's activity bar, SketchUp's tray in its auto-hide mode.
**For a contractor.** Pro: one rule to learn ("the icons on the left swap the list"); nothing to drag or dock; nothing lost off-screen. Con: you cannot see Layers and Notes at the same time; the left column gains a few icons.
**Why no scrolling.** The right rail no longer has a second scroll area under Selection. Each list gets the full height of its own panel.
**Effort.** Medium. The left rail already exists; this moves three tab bodies into it and adds the switcher.

### 4. "More…" opens a popover, never a longer list

**How it works.** Rare or wide editors (colour picker, arrowhead per end, dash pattern, Device description, revision rows, custom fields) open in a popover anchored to their row, on top of the canvas, closing on Esc or click-away. The row itself shows the current value in plain words ("Solid, 2 pt", "Arrow at end"). Only one level deep.
**Who does it.** Sketch Copenhagen (colour panels), Figma, Illustrator's "…" more options, tldraw and Excalidraw popovers, Visio's Format Shape pane (opened on demand).
**For a contractor.** Pro: the rail reads like a short summary he can scan; detail only when he asks. Con: a hidden thing must be labelled clearly (NN/g "strong scent") or it gets missed; two levels deep and people get lost.
**Why no scrolling.** A popover's height does not push the rail; a 10-row editor costs one row in the rail.
**Effort.** Small per field once there is one shared popover component (Radix Popover or the existing tooltip layer).

### 5. The rail follows the mode or tool (contextual, not configurable)

**How it works.** The rail's content is chosen by what you are doing, not by panels you opened: Sheet mode with nothing selected shows the Sheet; Viewport mode shows the plan's scale and underlay; Title block mode shows the title block fields and revisions; an armed draw tool shows "what the next shape will look like". The header word already says which mode you are in.
**Who does it.** AutoCAD and Office ribbon contextual tabs, Revit Type Selector, Rayon's Command section, Onshape feature dialogs, draw.io (Diagram tab when nothing is selected).
**For a contractor.** Pro: he never has to find the right panel; it comes to him. Con: things appear and disappear, so each state needs a clear heading so he knows why the rail changed.
**Why no scrolling.** Each state only carries its own fields, so the budget from pattern 1 applies per state.
**Effort.** Small. Plot already has the three modes and the armed-tool state; this is mostly making the rail switch whole views instead of adding sections.

### 6. Command search as the safety net

**How it works.** One shortcut (Rayon uses its command bar; Fusion uses S; Figma uses Ctrl+/) opens a search box. Typing "arrow", "lock", "schedule" or "calibrate" finds the command or the field and runs it or jumps to it. Anything cut from the rail or the selection bar is still one search away.
**Who does it.** Rayon command bar ("actions like aligning, copying etc. can be found through the command bar"), Fusion 360 S key, Figma Actions, VS Code.
**For a contractor.** Pro: never a dead end. Con: he has to know it exists; it is not a first-day tool, so it backs up the visible UI but cannot replace it.
**Why no scrolling.** It lets the visible rail stay short without making anything unreachable.
**Effort.** Small to medium. Plot's `command-bar.ts` is Rayon's active-command prompt, not a search, and Find (Ctrl+F, `src/sheet/find-search.ts`) searches job content (tags, rooms, notes), not commands. This adds a command and field index, either as a new mode of Find or as its own box.

### Rejected for Plot

- **Dockable tab groups and saved workspaces** (Photoshop, Affinity Studio Presets, AutoCAD workspaces, Bluebeam Profiles). Powerful for people who live in one tool all day, but they hand layout work to the user, and Isaiah already rejected them.
- **Floating palettes** (AutoCAD Properties and tool palettes, Visio undocked panes). They cover the drawing and get lost.
- **Collapsible accordions as the main fix.** Collapsing sections only moves the problem: users must remember to collapse, the state does not stick (Figma request), and SketchUp users still lose the bottom panel. Keep chevrons only as a minor extra.
- **Minimal hidden UI** (Procreate, Figma Minimize UI). Calm, but tools you cannot see are tools a new user cannot find.

## Recommendation for Plot

Use patterns 1, 2, 3 and 5 together, with 4 and 6 as support:

1. **Right rail does one job: this selection, or this mode.** Header word (Sheet / Viewport / Title block / the armed tool) says what you are looking at. This is Rayon's model, and Plot copies Rayon's chrome.
2. **Move Layers, Notes and Schedules to the left icon column, one open at a time** (Alt+1…). That removes the second scroll area outright, and it matches Rayon exactly.
3. **Put verbs on a selection bar above the selection** (rotate, flip, align, lock, hide, delete, plus one kind-specific action). That takes the Modify section out of the rail. Anchor it to the selection box, hide it during drags, so it does not draw the Illustrator and Miro complaints.
4. **Give each selection kind a ranked list that fits a 14-row budget at 1366 x 768,** with optional groups as one "+" row and rare editors in a popover. Enforce it with a Playwright check per selection kind, so a future field cannot quietly bring the scrollbar back.
5. **Add a command search (Find could grow a commands section)** so anything trimmed is still findable by name.

Why this mix: it gets to zero scrolling by design instead of by collapsing; nothing floats or docks, so there is nothing for Isaiah to arrange; each piece is something a contractor has already seen (Canva and Bluebeam bars, a phone app's tab icons, a settings list); and it stays inside the Rayon contract that the rest of Plot's chrome already follows. Rough total effort: two to three Cloud tickets (rail move and budget; selection bar; popovers plus command-bar indexing).
